// Work in metres along each stone. A bed can span two adjacent stones.
// Trim both, but emit the soil and coping once, at the nearest segment.
export function kerbBeds(surface,batch){
  const cells=new Map(), key=(x,z)=>Math.floor(x/4)+65536*Math.floor(z/4);
  const beds=new Map();
  for(const t of surface.treeList||[]){
    if(t.height<2.8)continue;
    const k=key(t.x,t.z);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(t);
  }
  function spans(x,z,dx,dz,len,side,width){
    const cuts=[];
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const trees=cells.get(key(x+dx*len/2,z+dz*len/2)+i+j*65536);
      if(!trees)continue;
      for(const t of trees){
        const u=(t.x-x)*dx+(t.z-z)*dz, v=((t.z-z)*dx-(t.x-x)*dz)*side;
        if(v<-.04||v>.84||u<-.78||u>len+.78)continue;
        if(v<.52)cuts.push([u-.74,u+.74]);
        if(u<0||u>len||width<1.9||beds.has(t))continue;
        const back=Math.min(width-1.1,Math.max(.78,v+.46));
        if(back<v+.27)continue;
        const point=(a,b,h)=>{
          const X=x+dx*(u+a)-dz*b*side,Z=z+dz*(u+a)+dx*b*side;
          return [X,surface.heightAt(X,Z)+h,Z];
        };
        const corners=[point(-.72,back,0),point(.72,back,0),point(0,back,0)];
        if(corners.some(([a,y,b])=>surface.grid.at(a,b)!==12||surface.deck.at(a,b)||
          Math.abs(y-surface.heightAt(t.x,t.z))>.055))continue;
        beds.set(t,{point,back,side,front:v<.52?-.075:.105});
      }
    }
    const out=[];let at=0;
    for(const [a,b] of cuts.sort((a,b)=>a[0]-b[0])){
      if(a>at+.025)out.push([at,a]);
      at=Math.max(at,b);
    }
    if(at<len-.025)out.push([at,len]);
    return out;
  }
  // blades on joints and the inside edge of the bed only. No shared RNG.
  function tuft(p,a,b,seed){
    for(let i=0;i<8;i++){
      const angle=seed+i*2.4, x=Math.sin(angle),z=Math.cos(angle);
      const u=a+x*.029,v=b+z*.026,h=.048+.013*((seed+i*5)%7);
      const l=p(u-z*.009,v+x*.009,.009),r=p(u+z*.009,v-x*.009,.009);
      const tip=p(u+x*h*.58,v+z*h*.58,h);
      const key=i%3?'c|#788045':'c|#a6a15e';
      batch.tri(key,l,r,tip,undefined,undefined,undefined,[.32,.44,1]);
      batch.tri(key,r,l,tip,undefined,undefined,undefined,[.44,.32,1]);
    }
  }
  function verge(x,z,dx,dz,side){
    const seed=Math.abs(Math.imul(Math.round(x*8),73856093)^Math.imul(Math.round(z*8),19349663));
    if(seed%9||surface.railAt(x,z)||surface.deck.at(x,z)||surface.parkAt?.(x,z))return;
    const p=(a,b,h)=>{
      const u=x+dx*a-dz*b*side,v=z+dz*a+dx*b*side;
      return [u,surface.heightAt(u,v)+h,v];
    };
    const [u,,v]=p(0,.17,0);
    if(surface.grid.at(u,v)!==12||surface.zebraBands?.some(([a,b,c,d])=>
      (x-a)**2+(z-b)**2<9||(x-c)**2+(z-d)**2<9))return;
    tuft(p,0,.144,seed);
    if(seed%2)tuft(p,.128,.149,seed+4);
  }
  function finish(){
    for(const [tree,{point:p,side,front:f,back:b}] of beds){
      const rect=(a,c,d,e,h,color,tint)=>{
        const v=[p(a,d,h),p(a,e,h),p(c,e,h),p(c,d,h)];
        if(side<0)v.reverse();
        batch.quad(color,...v,undefined,tint);
      };
      // Dark mulch grades into a joint at the perimeter. Flush paving leaves
      // the through path open, even on narrow pavements.
      // A shallow mound falls away from the root collar. Share vertices
      // at cell boundaries and keep loose chips inside the soil perimeter.
      const seed=Math.round(tree.x*137+tree.z*491);
      const noise=i=>{const n=Math.sin(seed+71.37*i)*43758.54;return n-Math.floor(n);};
      function earth(a,v){
        const [x,,z]=p(a,v,0);
        const r=Math.hypot(x-tree.x,z-tree.z);
        const fade=Math.min(1,(.72-Math.abs(a))*6,(v-f)*7,(b-v)*6);
        return p(a,v,.014+Math.max(0,fade)*(.029*Math.max(0,1-r/.55)+.006*noise(23*a+v)));
      }
      for(let i=0;i<9;i++)for(let j=0;j<6;j++){
        const a=-.72+i*.16,v=f+j*(b-f)/6,w=f+(j+1)*(b-f)/6;
        const points=[earth(a,v),earth(a,w),earth(a+.16,w),earth(a+.16,v)];
        if(side<0)points.reverse();
        const tint=points.map(([x,y,z])=>.53+.24*noise(Math.round(x*100)+Math.round(z*100)*107));
        batch.quad('c|#604932',...points,undefined,tint);
      }
      for(let i=0;i<44;i++){
        const a=(noise(i+94)-.5)*1.17,v=f+.12+noise(i+204)*(b-f-.26);
        const [x,y,z]=earth(a,v),theta=noise(i+311)*6.28;
        const l=.009+noise(i+430)*.018;
        batch.box(i%3?'c|#4b3627':'c|#846549',x,y,z,Math.cos(theta),Math.sin(theta),l,.004,l*.34);
      }
      for(const a of [-.74,.645])rect(a,a+.095,f,b,.025,'c|#978f80');
      rect(-.645,.645,b-.085,b,.025,'c|#978f80');
      // Sparse mixed-height growth on the soil side of the edging.
      for(const a of [-.55,.51]){
        const [x,,z]=p(a,b,0);
        const seed=Math.abs(Math.round(x*81+z*17));
        tuft(p,a,b-.16,seed);
        if(seed%3)tuft(p,a*.83,b-.22,seed+3);
        tuft(p,a,f+.19,seed+9);
      }
      if(f<0)rect(-.645,.645,f,f+.064,.022,'c|#554f45');
    }
    return beds.size;
  }
  return {spans,finish,verge};
}
