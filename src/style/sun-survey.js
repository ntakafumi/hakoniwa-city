// Height envelope along the sun direction. For a point in a street this
// gives the minimum elevation that can receive direct light. Units: metres.
export function shadowHeights(n,step,ground,roof,sun){
  const shadow=ground.slice(),run=Math.hypot(sun.x,sun.z);
  if(run<1e-5 || sun.y<=0)return shadow;
  const ray=[];
  for(let t=1;t*step<120;t+=Math.max(1,Math.floor(t*.15))){
    const dx=Math.round(t*sun.x/run),dz=Math.round(t*sun.z/run);
    ray.push([dx,dz,t*step*sun.y/run]);
  }
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const i=z*n+x;
    for(const [dx,dz,drop] of ray){
      const a=x+dx,b=z+dz;
      if(a<0||a>=n||b<0||b>=n)break;
      const j=a+b*n;
      shadow[i]=Math.max(shadow[i],ground[j]+roof[j*4]*.5-drop);
    }
  }
  return shadow;
}

// Projected solid angle between two elevations in a horizontal receiver's
// hemisphere. A tall building does not keep getting brighter indefinitely.
export function wallFraction(slope){return 1-1/(1+slope*slope);}
