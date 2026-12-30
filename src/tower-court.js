import {publicRoofs,entrances} from './landmarks/site.js';
import {centroid,orientedBox,pointInPolygon,rng} from './geo.js';
import {C} from './surface.js';
import {listLandmarks,placeOf} from './landmarks.js';
import {towerNest,mappedSupports} from './landmark-builders.js';
import {ironCover} from './road-wear.js';

export function buildingInfo(scene){
  return scene.buildings.map((b,i)=>{
    const ring=b.rings[0],n=ring.length-Number(ring.length>1 && ring[0][0]===ring.at(-1)[0] && ring[0][1]===ring.at(-1)[1]);
    const [x,z]=centroid(ring),o=orientedBox(ring);
    return {i,b,x,z,o,n,square:n===4 && o.short>6 && o.long/o.short<1.12};
  });
}

// A paved visitor plaza is opt-in. Never infer one just because a structure
// is tall: the four foundations and an occupied building are both required.
export function findCourts(scene,info,entries=listLandmarks()){
  const half=scene.size/2, courts=[], overhead=new Set(), buildings=new Map();
  for(const m of entries){
    if(!m.forecourt || m.kind!=='lattice-tower' || !m.fromMap)continue;
    const at=placeOf(scene,m.lat,m.lon);
    if(!at || !at.every(v=>Math.abs(v)<half-10))continue;
    const seed=info.filter(q=>q.square&&!q.b.minHeight&&Math.hypot(q.x-at[0],q.z-at[1])<(m.replace?.radius??30))
      .sort((a,b)=>b.b.height-a.b.height)[0];
    const nest=seed&&towerNest(info,seed);
    if(!nest || nest.nodes[1][0]<=40)continue;
    const support=mappedSupports(info,seed,nest.nodes[0][1],new Set());
    if(!support)continue;
    const {x,z,o:{ux,uz}}=seed;
    const local=(px,pz)=>[(px-x)*ux+(pz-z)*uz,(pz-z)*ux-(px-x)*uz];
    const feet=support.feet.map(q=>local(q.x,q.z));
    const reach=Math.max(...feet.flat().map(Math.abs));
    const hall=info.find(q=>!q.b.minHeight && !q.b.style?.hide && q.b.height>5 && q.b.height<40 &&
      q.o.short>reach*.55 && q.o.long<reach*2.2 && pointInPolygon(x,z,q.b.rings));
    if(!hall)continue;
    const radius=reach+7.5,bound=radius*1.42;
    const court={x,z,ux,uz,radius,feet,bound,local,exclusions:[]};
    for(const q of [...nest.nest,...nest.slivers,...nest.decks,...support.strips])overhead.add(q.b);
    buildings.set(hall.b,m.forecourt);
    courts.push(court);
  }
  const roofs=publicRoofs(scene,info,entries);
  for(const b of roofs.keys())overhead.add(b);
  return {courts,buildings,overhead,roofs,access:entrances(scene,info,entries)};
}

export function layCourts(scene,surface,{courts,buildings,overhead,roofs}){
  const {grid,half}=surface;
  const green=new Set(scene.groundHints?.green),stride=Math.ceil(scene.size/4);
  for(const court of courts){
    const {x,z,bound,local,radius}=court;
    const clear=[];
    const inGreen=(a,b)=>green.has(Math.floor((a+half)/4)+stride*Math.floor((b+half)/4));
    for(const id of green){
      const px=id%stride*4-half,pz=Math.floor(id/stride)*4-half;
      if(Math.abs(px-x)<bound+5 && Math.abs(pz-z)<bound+5)court.exclusions.push([px,pz]);
    }
    // Keep mapped surfaces and water. The same grid controls scattering,
    // collision policies and blades of grass. No separate visual-only floor.
    for(let j=grid.col(z-bound);j<=grid.col(z+bound);j++)for(let i=grid.col(x-bound);i<=grid.col(x+bound);i++){
      const k=j*grid.n+i,px=(i+.5)*grid.cell-half,pz=(j+.5)*grid.cell-half;
      if(grid.data[k]!==C.LOT || inGreen(px,pz) || surface.wet.at(px,pz) || surface.deck.at(px,pz) || surface.railAt(px,pz))continue;
      const [a,b]=local(px,pz);
      if(Math.max(Math.abs(a),Math.abs(b))<=radius){
        grid.data[k]=C.PLAZA;
        clear.push(k);
      }
    }
    // Ease local grade between the fixed hall, foundations and street.
    // Both the terrain mesh and the walk sampler use this same field.
    const {n,heights,step}=surface.terrain;
    const cells=new Set(clear), movable=[];
    for(let row=1;row<n-1;row++)for(let col=1;col<n-1;col++){
      const px=col*step-half,pz=row*step-half;
      if(cells.has(grid.index(px,pz)))movable.push(row*n+col);
    }
    const work=new Float32Array(movable.length);
    for(let pass=0;pass<18;pass++){
      for(let i=0;i<movable.length;i++){
        const j=movable[i];
        work[i]=heights[j]*.2+.2*(heights[j-1]+heights[j+1]+heights[j-n]+heights[j+n]);
      }
      for(let i=0;i<movable.length;i++)heights[movable[i]]=work[i];
    }
  }
  surface.courts=courts;
  surface.courtBuildings=buildings;
  surface.overheadParts=overhead;
  surface.publicRoofs=roofs;
  if(courts.length)surface.courtAt=(x,z)=>grid.at(x,z)===C.PLAZA &&
    courts.some(c=>c.local(x,z).every(t=>Math.abs(t)<=c.radius));
}

// A repeatable, metre-scaled sheet. The stone varies in colour across
// courses and has a thin light-facing arris on the lip of each joint.
function stoneSheet(){
  const canvas=document.createElement('canvas'),N=1024;
  canvas.width=canvas.height=N;
  const ctx=canvas.getContext('2d'),random=rng(894);
  ctx.fillStyle='#696664';ctx.fillRect(0,0,N,N);
  for(let row=0;row<32;row++){
    const offset=(row%2)*32;
    for(let i=0;i<16;i++){
      const x=i*64+offset,y=row*32,c=150+Math.floor(random()*25);
      const warm=random()*8;
      for(const a of x+64>N?[x,x-N]:[x]){
        ctx.fillStyle='rgb('+(c+warm)+','+c+','+(c-5-warm)+')';ctx.fillRect(a+1,y+1,63,31);
        ctx.fillStyle='rgba(255,250,235,.38)';ctx.fillRect(a+1,y+1,63,1);ctx.fillRect(a+1,y+1,1,31);
        ctx.fillStyle='rgba(42,37,35,.23)';ctx.fillRect(a+1,y+31,63,1);ctx.fillRect(a+63,y+1,1,30);
      }
    }
  }
  const tex=ctx.getImageData(0,0,N,N);
  for(let i=0;i<tex.data.length;i+=4){
    const grain=12*(random()+random()-1)-(random()<.02?random()*41:0);
    for(let j=0;j<3;j++)tex.data[i+j]+=grain;
  }
  ctx.putImageData(tex,0,0);
  return canvas;
}

export function paintCourt(ctx,c,mask=false){
  const {x,z,ux,uz,radius:r,feet}=c;
  ctx.save();
  if(c.exclusions.length){
    ctx.beginPath();ctx.rect(x-c.bound,z-c.bound,c.bound*2,c.bound*2);
    for(const [px,pz] of c.exclusions)ctx.rect(px,pz,4,4);
    ctx.clip('evenodd');
  }
  ctx.transform(ux,uz,-uz,ux,x,z);
  ctx.beginPath();ctx.rect(-r,-r,2*r,2*r);ctx.clip();
  if(mask){
    ctx.fillStyle='#00ffff';ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();return;
  }
  if(!c.sheet)c.sheet=stoneSheet();
  const tile=ctx.createPattern(c.sheet,'repeat');
  tile.setTransform(new DOMMatrix().scale(.01));
  ctx.fillStyle=tile;ctx.fillRect(-r,-r,2*r,2*r);
  // Granite border courses and slotted perimeter drains.
  for(let side=0;side<4;side++){
    ctx.rotate(Math.PI/2);
    const strip=(v,w,ink,len=v)=>{ctx.fillStyle=ink;ctx.fillRect(-len,v-w/2,len*2,w);};
    for(const v of [33.92,39.04,44.16]){
      strip(v,.34,'rgba(46,45,44,.52)');
      strip(v-.14,.019,'rgba(237,232,216,.65)');
      strip(v+.14,.026,'rgba(27,26,24,.51)');
    }
    const at=39.04;
    strip(at,.16,'#464543');strip(at,.119,'#252524');
    ctx.beginPath();ctx.strokeStyle='#777671';ctx.lineWidth=.12;
    ctx.moveTo(-at,at);ctx.lineTo(at,at);ctx.setLineDash([.021,.036]);ctx.stroke();ctx.setLineDash([]);
    strip(r-.46,.91,'rgba(55,52,50,.52)',r);
    for(const u of [-25.6,17.92])ironCover(ctx,u,at-1.01,side*59+u*50);
  }
  // Slight discolouration around ironwork and along flow paths.
  const random=rng(1083);
  for(let i=0;i<96;i++){
    const a=(random()*2-1)*r,b=(random()*2-1)*r;
    ctx.save();ctx.translate(a,b);ctx.rotate(random()*Math.PI);
    ctx.scale(1.5+random()*6,.28+random()*1.75);
    const wash=ctx.createRadialGradient(0,0,.06,0,0,1);
    wash.addColorStop(0,'rgba(69,55,39,.14)');wash.addColorStop(1,'rgba(77,64,49,0)');
    ctx.fillStyle=wash;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const [a,b] of feet){
    ctx.save();ctx.translate(a,b);
    for(const [w,alpha] of [[10,.08],[9,.11],[8.1,.24],[7.5,.37]]){
      ctx.fillStyle='rgba(38,32,24,'+alpha+')';ctx.fillRect(-w/2,-w/2,w,w);
    }
    ctx.strokeStyle='#625f5c';ctx.lineWidth=.25;ctx.strokeRect(-4.23,-4.23,8.46,8.46);
    ctx.restore();
  }
  ctx.restore();
}

// Cantilevered visitor entrance. The door stays clear; the two glazed
// side wings carry the counters and the ticket windows under the eaves.
export function visitorEntrance(e,P,base,g,fine,batch,signPanel,identity,solids){
  const words=identity?.hall;
  if(e.len<16 || g<3)return;
  const box=(key,t,out,y,w,h,d,large=false)=>{
    const [x,,z]=P(t+e.len/2,out,base+y);
    (large?batch:fine).box('c|'+key,x,base+y,z,e.dx,e.dz,w/2,h/2,d/2,{bottom:true});
  };
  const top=g-.08,metal='#434646',trim='#b9b9b3',ember='#ad3b23',dark='#262a2c';
  const span=Math.min(24,e.len-2);
  box(metal,0,1.44,top,span,.25,3,true);
  box('#c5b8a3',0,1.4,top-.15,span-.1,.055,2.85,true);
  box(ember,0,2.99,top+.03,span,.29,.12,true);
  box(trim,0,3,top+.205,span+.02,.056,.17);
  box(dark,0,2.99,top-.14,span,.043,.09);
  if(words){
    const dir=e.nx*e.dz-e.nz*e.dx>0?-1:1;
    const [x,y,z]=P(e.len/2,3.08,base+top+.08);
    signPanel(batch,'s|'+words+'|#972e20|#fff8ee|h|',x,y,z,e.dx*dir,e.dz*dir,2.56,.335,.069);
  }
  for(let t=-span/2+.65;t<span/2;t+=1.5){
    box('#66625e',t,1.47,top-.19,.04,.045,2.68);
    for(const d of [.84,2.38]){
      box(metal,t+.4,d,top-.189,.21,.023,.21);
      box('#fff3ce',t+.4,d,top-.209,.155,.023,.155);
    }
  }
  const dir=e.nx*e.dz-e.nz*e.dx>0?-1:1;
  for(const side of [-1,1]){
    const at=4.8*side;
    const p=P(e.len/2+at-2.24,.31,base),q=P(e.len/2+at+2.24,.31,base);
    solids.segment(p[0],p[2],q[0],q[2],.29,1.1,base);
    box(metal,at,.18,.53,4.65,1.06,.44,true);
    box('#998773',at,.428,.45,4.59,.79,.07);
    box(trim,at,.52,1.045,4.85,.085,.4);
    box(dark,at,.39,2.52,4.7,.46,.18);
    for(let i=-1;i<=1;i++){
      const t=at+i*1.5;
      box(metal,t-.75,.38,1.695,.04,1.26,.065);
      box(dark,t,.39,1.23,.48,.29,.06);
      box(trim,t,.56,1.105,.48,.045,.27);
      box('#dad5c8',t+.48,.389,1.48,.25,.38,.026);
      for(let j=0;j<5;j++)box(j?metal:ember,t+.48,.405,1.61-j*.049,.18,j?.013:.037,.009);
    }
    // Fixed displays behind the side panes, off the public path.
    if(e.len>27 && Array.isArray(identity?.directory)){
      const u=side*9.35;
      box(dark,u,-.23,1.61,2.9,1.55,.1);
      box('#e4ddcc',u,-.164,1.61,2.75,1.42,.05);
      box(ember,u,-.126,2.15,2.72,.285,.021);
      const panel=(text,y,h,bg,fg)=>{
        const [x,level,z]=P(e.len/2+u,-.092,base+y);
        signPanel(batch,'s|'+text+'|'+bg+'|'+fg+'|h|',x,level,z,e.dx*dir,e.dz*dir,1.33,h,.021);
      };
      panel(words,2.15,.137,ember,'#ffffff');
      identity.directory.slice(0,4).forEach((row,i)=>{
        panel(row,1.851-i*.26,.126,i%2?'#e2ded4':'#f2eee5',dark);
      });
    }
    box(metal,at+2.25,.38,1.695,.04,1.26,.065);
    if(words){
      const [x,y,z]=P(e.len/2+at,.5,base+2.52);
      signPanel(batch,'s|TICKETS|#262a2c|#fff5df|h|',x,y,z,e.dx*dir,e.dz*dir,1.02,.195,.032);
    }
  }
  for(let i=-Math.floor(e.len/5);i<=Math.floor(e.len/5);i++){
    if(!i)continue;
    box(metal,i*2.4,.071,g/2,.071,g,.13);
    box(trim,i*2.4,.14,g/2,.021,g,.016);
  }
}
