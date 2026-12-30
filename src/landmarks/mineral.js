// Tileable value noise, evaluated once on the CPU. One set of colour and
// normal texels is shared by the stone courses in this town.
import {rng} from '../geo.js';

function field(n,rand){
  const a=Float32Array.from({length:n*n},()=>rand()-.5);
  return (u,v)=>{
    const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);
    const dx=x-i,dy=y-j,tx=dx*dx*(3-2*dx),ty=dy*dy*(3-2*dy);
    const l=j*n,r=((j+1)%n)*n,k=(i+1)%n;
    return ((1-tx)*a[l+i]+tx*a[l+k])*(1-ty)+((1-tx)*a[r+i]+tx*a[r+k])*ty;
  };
}

export function granite(size=512, damp=false, seed=493){
  const color=new Uint8ClampedArray(size*size*4), bump=new Uint8ClampedArray(size*size*4);
  const rand=rng(seed);
  const [rain,wash,lichen,pit,grain,specks]=[4,7,15,37,86,172].map(n=>field(n,rand));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4, u=x/size,v=y/size;
    const a=wash(u,v),b=lichen(u,v),c=pit(u,v),d=grain(u,v),e=specks(u,v);
    const dust=rand()-.5, fleck=rand();
    const trace=rain(u*3%1,v);
    const runoff=Math.max(0,trace*.74+.31*a+.19*b+c*.1+d*.12);
    const bio=b+.39*c+.24*d+.26*e+.18*dust;
    const patch=Math.min(1,Math.max(0,(bio+.16*a-.38)*14));
    const moss=Math.min(1,Math.max(0,(a+.36*c-.27*b+.14*e+.14*dust-(damp?.08:.48))*6));
    const dark=1-(damp?.19:.08)-runoff*.86;
    const level=(1+.16*b+.16*c+.23*d+.34*e+.34*dust+.17*a+
      (fleck<.068?-.43:fleck>.968?.29:0))*dark;
    color[i]=158*level+25*a+patch*45-moss*58;
    color[i+1]=157*level+patch*53-moss*38;
    color[i+2]=154*level-27*a+patch*71-moss*74;
    color[i+3]=255;
    bump[i]=132+46*b+34*c+30*d+19*e+18*dust+9*patch-26*runoff;
    bump[i+3]=255;
  }
  return {color,bump};
}
