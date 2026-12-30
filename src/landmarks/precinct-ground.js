import {C} from '../surface.js';
import {hash2} from '../geo.js';

// Stone setting is inferred from the axes of existing approaches. Leave
// marked roads, rail, water, natural ground and unrelated buildings alone.
const court=new Set([C.PLAZA,C.PROMENADE,C.FOOTPATH,C.LOT]);
const pathSites={
  'todaiji-daibutsuden':{from:33.7,to:115.51,w:8.23,pitch:.93,n:7},
  'fushimi-inari-romon':{from:10.55,to:35.34,w:5.723,pitch:.976,n:6,torii:359847610},
  'fushimi-inari-naihaiden':{from:7.34,to:17.35,w:5.671,pitch:.941,n:5},
  'asakusa-jinja':{from:6.79,to:53.16,w:3.69,pitch:.87,n:3,torii:1131143799},
  'sensoji-hozomon':{from:-39.11,to:27.71,w:8.17,pitch:.829,n:7},
  'sensoji-nitenmon':{from:-13.14,to:10.38,w:3.11,pitch:.793,n:3},
  'sensoji-hondo':{from:30.28,to:50.17,w:8.34,pitch:.869,n:7},
  'sensoji-kaminarimon':{from:-9.16,to:10.095,w:4.72,pitch:.736,n:4}
};
export function precinctGround(scene,surface){
  const sites=[];
  for(const q of surface.landmarkSites||[]){
    const cfg=pathSites[q.id];
    if(!cfg || !Number.isFinite(q.facing))continue;
    // Join the shrine steps to the centre of the surveyed torii. The
    // centre line and the axis of the sanctuary are not exactly parallel.
    const gate=cfg.torii&&scene.mappedTorii?.find(g=>g.way===cfg.torii);
    const theta=q.facing*Math.PI/180,c=-Math.cos(theta),s=Math.sin(theta);
    const x=q.x+s*cfg.from,z=q.z+c*cfg.from;
    const angle=gate?Math.atan2(x-gate.x,gate.z-z):Math.atan2(-s,c);
    const a=Math.cos(angle),b=Math.sin(angle);
    const d=gate?Math.hypot(gate.x-x,gate.z-z)+2.45:cfg.to-cfg.from;
    const xy=(u,v)=>[x+a*u-b*v,z+b*u+a*v];
    const height=Math.max(1,Math.ceil(d/cfg.pitch)),pitch=d/height,gap=cfg.w/cfg.n;
    const tiles=[],borders=[],posts=[];
    const isPath=(u,v)=>court.has(surface.grid.at(...xy(u,v)))&&!surface.wet.at(...xy(u,v))&&!surface.deck.at(...xy(u,v));
    for(let i=0;i<height;i++){
      const v=(i+.5)*pitch;
      for(let j=0;j<cfg.n;j++){
        const u=gap*(j-(cfg.n-1)*.5),at=xy(u,v);
        if(!isPath(u,v)||!isPath(u-gap*.445,v)||!isPath(u+gap*.445,v))continue;
        const n=hash2(Math.round(at[0]*11),Math.round(at[1]*11));
        tiles.push([u-gap*.5,i*pitch,n&7,(n>>>7)&15]);
      }
      for(const side of [-1,1]){
        const u=side*(cfg.w*.5+.181);
        if(isPath(u,v))borders.push([u,i*pitch,side]);
      }
    }
    for(const p of surface.solids.list())if(p.kind==='circle'&&p.type==='post'&&p.r<1.24){
      const u=(p.x-x)*a+(p.z-z)*b,v=(p.z-z)*a-(p.x-x)*b;
      if(v>=-6&&v<d+3&&Math.abs(u)<cfg.w*.5+10)posts.push([u,v,p.r]);
    }
    sites.push({x,z,d,a,b,tiles,borders,posts,pitch,gap});
  }
  return sites.length?sites:null;
}
export function shadeApproaches(ctx,pattern,sites,x0,z0,span,scale){
  if(!sites)return;
  const fill=pattern(ctx,'lot','#b5b0a6',1.31),border=pattern(ctx,'lot','#86847d',1.566);
  for(const {x,z,d,a,b,tiles,borders,posts,pitch,gap} of sites){
    if(x+d+19<x0||z+d+19<z0||x-d-19>x0+span||z-d-19>z0+span)continue;
    ctx.save();ctx.transform(a,b,-b,a,x,z);
    ctx.globalAlpha=.86;ctx.fillStyle=fill;
    ctx.beginPath();
    for(const [u,v] of tiles)ctx.rect(u,v,gap+.03,pitch+.017);
    ctx.fill();
    const line=Math.min(.122,Math.max(.018,.72/scale));
    for(const [u,v,k,variation] of tiles){
      ctx.globalAlpha=.038+variation*.008;
      ctx.fillStyle=k<2?'#efdfbe':k<4?'#6e7277':k<6?'#414748':'#e1d9c5';
      ctx.fillRect(u,v,gap,pitch);
      if(scale<3)continue;
      ctx.fillStyle='#49463f';ctx.globalAlpha=.69;
      ctx.fillRect(u,v,line,pitch+.009);
      ctx.fillRect(u,v,gap,line);
      ctx.fillStyle='#ffefda';ctx.globalAlpha=.39;
      ctx.fillRect(u+line,v+line,gap-line,.034);
      if(k===1&&variation<6){
        ctx.fillStyle='#625949';ctx.globalAlpha=.19;
        ctx.fillRect(u+line,v+line,.041*variation,.067);
      }
    }
    for(const [u,v,s] of borders){
      ctx.fillStyle=border;ctx.globalAlpha=.88;
      ctx.fillRect(u-.178,v,.359,pitch+.008);
      ctx.fillStyle='#48483e';ctx.globalAlpha=.74;
      ctx.fillRect(u+.114*s,v,line,pitch+.008);
      ctx.fillRect(u-.178,v,.353,line);
      if(scale>5){
        ctx.globalAlpha=.58;
        for(let j=0;j<9;j++)ctx.fillRect(u-.084,v+(j+.24)*pitch/9,.174,.03);
      }
    }
    for(const [u,v,r] of posts) {
      const shadow=ctx.createRadialGradient(u,v,r*.34,u,v,r*2.97);
      shadow.addColorStop(0,'rgba(41,32,23,.71)');
      shadow.addColorStop(.32,'rgba(60,55,44,.37)');
      shadow.addColorStop(1,'rgba(85,74,51,0)');
      ctx.globalAlpha=1;ctx.fillStyle=shadow;
      ctx.fillRect(u-r*3,v-r*3,r*6,r*6);
    }
    ctx.restore();
  }
}
