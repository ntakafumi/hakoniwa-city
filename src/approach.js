import { C } from './surface.js';
import { rng } from './geo.js';

// Width of the clear walk, width of the improved ground and maximum setback.
// "shop" includes mapped ground-floor tenants of offices and apartments.
const finishes={
  house:[1.25,5.6,5.8], townhouse:[1.28,4.8,3.6],
  apartment:[2.08,8.6,6], office:[2.32,11,6.6], public:[2.8,13,7],
  shop:[1.76,12,6.2], tower:[3.2,14,7], warehouse:[3,10,6]
};
export function planApproaches(scene,surface,lots){
  const plans=new Map(), byCell=new Map();
  const {grid,half}=surface,green=new Set(scene.groundHints?.green),paved=new Set(scene.groundHints?.paved);
  const stride=Math.ceil(scene.size/4);
  const hint=(x,z)=>Math.floor((x+half)/4)+stride*Math.floor((z+half)/4);
  const clear=(x,z)=>{
    if(Math.abs(x)>=half-.3||Math.abs(z)>=half-.3||grid.at(x,z)!==C.LOT)return false;
    return !(green.has(hint(x,z)) || surface.wet.at(x,z)||surface.deck.at(x,z)||surface.railAt(x,z)||
      surface.cycleAt?.(x,z)||surface.parkAt?.(x,z)||surface.forecourtAt?.(x,z));
  };
  for(const lot of lots){
    const b=scene.buildings[lot.index],f=lot.front,type=lot.use||lot.kind;
    if(!f||!b||!Object.hasOwn(finishes,type)||b.minHeight>0||b.style?.hide||surface.courtBuildings?.has(b))continue;
    const [walk,width,max]=finishes[type];
    const dx=lot.entry[0]-f.x,dz=lot.entry[1]-f.z,shift=f.dx*dx+f.dz*dz;
    const x=f.x+shift*f.dx,z=f.z+shift*f.dz;
    const halfWidth=Math.min(width*.5,f.len*.5-Math.abs(shift)-.03);
    if(halfWidth<walk*.5)continue;
    const origin=surface.heightAt(x+.26*f.nx,z+.26*f.nz);
    const reach=(u,limit)=>{
      const px=x+u*f.dx,pz=z+u*f.dz;
      let d=0;
      for(let i=1;i<=Math.floor(limit*4);i++){
        const q=i*.25, ax=px+q*f.nx,az=pz+q*f.nz;
        if(!clear(ax,az)||Math.abs(surface.heightAt(ax,az)-origin)>.19+q*.15)break;
        d=q;
      }
      return d;
    };
    const depth=Math.min(...[-1,0,1].map(a=>reach(a*walk*.46,max)));
    if(depth<.75)continue;
    const apron=Math.min(depth, type==='house'?4.25:type==='townhouse'?3:4.75);
    // Stop the sides independently at irregular boundaries, rather than
    // paving the bounding box of a whole parcel or the road beyond it.
    const bins=Math.ceil(halfWidth/.45),step=halfWidth/bins,bands=[];
    for(let k=-bins;k<bins;k++){
      const left=k*step,right=left+step;
      const d=Math.min(reach(left+.03,apron),reach(right-.03,apron));
      if(d<.5)continue;
      const last=bands.at(-1);
      if(last&&last.depth===d&&Math.abs(last.right-left)<.01)last.right=right;
      else bands.push({left,right,depth:d});
    }
    const seed=lot.seed>>>0,solid=paved.has(hint(x+f.nx,z+f.nz));
    const a={x,z,f,type,walk,halfWidth,depth,apron,bands,seed,solid};
    plans.set(b,a);
    lot.approach=a;
    // Coarse spatial hash followed by an exact point test on rotated edges.
    const r=halfWidth+depth+.6;
    for(let j=Math.floor((z-r)/8);j<=Math.floor((z+r)/8);j++)
      for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++){
      const id=j*65536+i,prev=byCell.get(id);
      if(prev)prev.push(a);else byCell.set(id,[a]);
    }
  }
  surface.approaches=plans;
  surface.approachAt=(x,z)=>{
    const choices=byCell.get(Math.floor(z/8)*65536+Math.floor(x/8));
    if(!choices)return false;
    for(const a of choices){
      const {f}=a,u=(x-a.x)*f.dx+(z-a.z)*f.dz,d=(x-a.x)*f.nx+(z-a.z)*f.nz;
      if(d<0)continue;
      if(Math.abs(u)<=a.walk/2 && d<=a.depth)return true;
      for(const b of a.bands)if(u>=b.left&&u<=b.right&&d<=b.depth)return true;
    }
    return false;
  };
  return plans;
}

const palette={
  house:['#9c9589','#797877','#a09481'],townhouse:['#837264','#766a62','#957863'],
  apartment:['#998c7e','#82786c','#817779'],office:['#999a96','#888c90','#797d81'],
  public:['#a49e97','#9b9c99','#aba197'],tower:['#787d80','#888880','#74797c'],
  shop:['#916f57','#847468','#777577','#8d806a','#927e72'],warehouse:['#898886','#78787b','#797a7b']
};

// Shared tiles. The local axis is the actual front wall, including on
// skewed plots; the scale and joint widths do not follow the camera.
function tileSheet(type,variant){
  const c=document.createElement('canvas');
  c.width=c.height=512;
  const g=c.getContext('2d'),colour=palette[type][variant],rand=rng(1557+variant);
  const n=type==='shop'?16:type==='apartment'?12:type==='warehouse'?3:8;
  const rows=type==='apartment'||type==='shop'?n:n*2;
  const w=512/n,h=512/rows;
  g.fillStyle='#514e49';g.fillRect(0,0,512,512);
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const x=i*w,y=j*h;
    g.fillStyle=colour;g.fillRect(x+.55,y+.55,w-1.1,h-1.1);
    g.fillStyle=rand()<.52?'rgba(23,16,13,.12)':'rgba(255,244,227,.13)';
    g.globalAlpha=rand();g.fillRect(x+.7,y+.7,w-1.4,h-1.4);g.globalAlpha=1;
    g.fillStyle='rgba(255,249,236,.26)';g.fillRect(x+.8,y+.8,w-1.6,.96);
    g.fillRect(x+.8,y+.8,.96,h-1.6);
    g.fillStyle='rgba(31,25,21,.22)';g.fillRect(x+1,y+h-1.75,w-1,1.1);
  }
  const data=g.getImageData(0,0,512,512);
  for(let i=0;i<data.data.length;i+=4){
    const v=(rand()+rand()-1)*15;
    for(let j=0;j<3;j++)data.data[i+j]+=v;
  }
  g.putImageData(data,0,0);return c;
}

export function approachPainter(){
  const cache=new Map();
  return (ctx,a,pattern,scale)=>{
    const {x,z,f,type,seed,halfWidth:w,walk,depth,apron,bands}=a;
    const home=type==='house'||type==='townhouse',variant=(seed>>>7)%palette[type].length;
    const key=type+variant;
    if(!cache.has(key))cache.set(key,tileSheet(type,variant));
    const stone=ctx.createPattern(cache.get(key),'repeat');
    stone.setTransform(new DOMMatrix().scale((type==='shop'?4:4.8)/512));
    ctx.save();ctx.transform(f.dx,f.dz,f.nx,f.nz,x,z);
    ctx.beginPath();
    for(const b of bands)ctx.rect(b.left,0,b.right-b.left+.003,b.depth);
    ctx.rect(-walk/2,0,walk,depth);ctx.clip();
    function rect(col,u,d,width,len){ctx.fillStyle=col;ctx.fillRect(u,d,width,len);}
    if(home){
      const ballast=pattern(ctx,'lot',a.solid?'#9e9992':'#847f73',a.solid?2.1:.92);
      rect(ballast,-w,0,2*w,apron);
      const joint=a.solid?.018:.056;
      const n=Math.max(1,Math.round(depth/.58)),length=depth/n;
      rect('#605e57',-walk*.5,0,walk,depth);
      for(let j=0;j<n;j++){
        const gap=joint*.5;
        rect(j%3===1?'#afa99d':'#b8b3aa',-walk*.5+gap,j*length+gap,walk-joint,length-joint);
        rect('rgba(244,241,224,.62)',-walk*.5+gap,j*length+gap,walk-joint,.022);
      }
      for(const side of [-1,1])rect('#74726b',side*walk/2-.035,0,.07,apron);
    }else{
      rect(stone,-w,0,2*w,depth);
      const border='rgba(29,29,27,.36)';
      const inset=type==='shop'&&seed%3===1?.036:type==='warehouse'?0:.078;
      if(seed%3!==2)for(const side of [-1,1])rect(border,walk*side*.5-inset,0,inset*2,depth);
      rect(border,-w,apron-.18,2*w,.18);
      rect('rgba(245,239,215,.44)',-w,apron-.185,2*w,.017);
      if(apron>1.8 && (seed%3!==0 || type==='shop')){
        const d=apron-.29;
        rect('#605f5c',-w,d,2*w,.112);rect('#2d302f',-w,d+.018,2*w,.075);
        if(scale>12){
          ctx.beginPath();ctx.moveTo(-w,d+.055);ctx.lineTo(w,d+.055);ctx.lineCap='butt';
          ctx.setLineDash([.023,.037]);ctx.lineWidth=.076;ctx.strokeStyle='#888983';ctx.stroke();
        }
      }
    }
    const shade=ctx.createLinearGradient(0,0,0,Math.min(depth,home?.97:1.52));
    shade.addColorStop(0,'rgba(23,20,19,.31)');shade.addColorStop(.34,'rgba(38,33,27,.13)');shade.addColorStop(1,'rgba(45,41,37,0)');
    rect(shade,-w,0,2*w,depth);
    const worn=ctx.createLinearGradient(-walk*.5,0,walk*.5,0);
    worn.addColorStop(0,'rgba(245,235,206,0)');worn.addColorStop(.45,'rgba(245,235,206,.135)');worn.addColorStop(1,'rgba(245,235,206,0)');
    rect(worn,-walk*.5,0,walk,depth);
    if(a.prop){
      const {u,d,r}=a.prop;
      ctx.save();ctx.translate(u,d);ctx.scale(r*1.9,r*1.4);
      const ao=ctx.createRadialGradient(0,0,.22,0,0,1);
      ao.addColorStop(0,'rgba(22,18,16,.74)');ao.addColorStop(1,'rgba(22,18,16,0)');
      rect(ao,-1,-1,2,2);ctx.restore();
    }
    ctx.restore();
  };
}

// Add only a few deliveries. The doorway and a full-width strip to the
// street stay free. These pieces use the same distance culling as the mailboxes.
export function dressApproaches(scene,surface,lots,fine,claimed,onPad,claim){
  const counts={parcels:0,lockers:0};
  const cycles=(scene.pois||[]).filter(p=>p.class==='bicycle_parking'||p.class==='bicycle_rental');
  for(const {approach:a} of lots){
    if(!a)continue;
    const {type,f,seed,walk,bands}=a,locker=type==='apartment';
    if(!locker&&type!=='house'&&type!=='townhouse')continue;
    if((seed>>>12)%100>=(locker?39:20))continue;
    const r=locker?.48:.33;
    const first=(seed&32)?1:-1;
    const positions=locker?[[2.66,.69]]:[[1.45,.67],[1.12,1.06],[1.77,.71]];
    place:for(const [offset,d] of positions)for(const sign of [first,-first]){
      const u=sign*offset;
      const point=(t,v)=>[a.x+t*f.dx+v*f.nx,a.z+t*f.dz+v*f.nz];
      const [x,z]=point(u,d),y=surface.heightAt(x,z);
      if(Math.abs(u)-r<walk/2+.1||claimed(x,z,r)||onPad(x,z,r)||surface.solids.hit(x,z,null,r))continue;
      if(cycles.some(p=>Math.hypot(x-p.x,z-p.z)<3.5))continue;
      if(![-r,0,r].every(t=>bands.some(b=>b.left<=u+t&&u+t<=b.right&&b.depth>=d+r)&&
        [-.28,.28].every(v=>{
          const [px,pz]=point(u+t,d+v);
          return Math.abs(y-surface.heightAt(px,pz))<.042&&surface.classAt(px,pz)===C.LOT;
        })))continue;
      if(!claim(x,z,r))continue;
      const box=(col,t,h,v,w,height,depth)=>{
        const [px,pz]=point(u+t,d+v);
        fine.box('c|'+col,px,y+h,pz,f.dx,f.dz,w/2,height/2,depth/2);
      };
      a.prop={u,d,r};
      if(locker){
        counts.lockers++;
        box('#343739',0,.69,0,.84,1.42,.48);
        const paint=seed&1?'#858580':'#5e686d';
        for(const side of [-1,1]){
          let base=.08;
          for(const size of side<0?[.56,.39,.32]:[.45,.23,.27,.32]){
            const t=side*.205;
            box(paint,t,base+size/2,.249,.393,size-.019,.022);
            box('#252728',t+.125,base+size*.54,.264,.07,.03,.012);
            base+=size;
          }
        }
        box('#1e262a',.167,1.195,.264,.21,.15,.015);
        box('#9ab8b2',.167,1.224,.274,.15,.052,.008);
        box('#939089',0,1.411,.01,.87,.027,.53);
      }else{
        counts.parcels++;
        const parcel=(t,v,base,w,h,l)=>{
          box('#b48b5d',t,base+h/2,v,w,h,l);
          box('#dcc093',t,base+h/2,v+l/2,.054,h,.004);
          box('#dbc196',t,base+h,v,.054,.005,l);
          box('#f2ebd7',t-.09,base+h+.002,v,.105,.005,.136);
          box('#514844',t-.09,base+h+.006,v+.036,.082,.003,.017);
        };
        parcel(0,0,-.018,.49,.29,.36);
        if(seed&4)parcel(.04,-.026,.272,.355,.13,.25);
      }
      surface.solids.as('other').circle(x,z,r,locker?1.4:.38);
      break place;
    }
  }
  return counts;
}
