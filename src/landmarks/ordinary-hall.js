import {templeRoof} from './pavilion.js';
import {beam} from '../landmark-builders.js';

// The footprint stays in the map. The trim is inferred, and never used
// as evidence for a measured bay count, construction date or colour.
export function hallSection(b,box,ratio,survey,style,shrine,wallTop,podium) {
  const seeded=b.seed>>>0;
  const lacquer=shrine && (seeded%5<3 || b.hallUse?.faith==='shinto'&&seeded%5===3);
  const finish=style.wall?'c|'+style.wall:woodFinish(lacquer,seeded);
  const s=Math.min(1.36,Math.max(.56,box.short*.12));
  const profile={shrine,finish,trim:lacquer?'v|#803723':'w|#482f23',
    timber:lacquer?'c|#8e3c2b':'c|#594235',s,ink:lacquer?'c|#352628':'c|#241e19',lacquer,wallTop};
  if(survey||style.height||style.roofShape||b.rings.length!==1||b.minHeight||
      box.short<3.5||box.short>30||box.long>54||box.long>box.short*3.4||
      ratio<.94||wallTop<2.8||wallTop>18||b.hallUse?.form==='pagoda')return profile;
  const apron=Math.min(1.81,s*(shrine?1.13:1.55));
  const rise=Math.min(b.known?Math.max(.65,wallTop-2.48):5.1,(box.short*.5+apron)*(shrine?.66:.565),6);
  const top=b.known?wallTop:wallTop+rise;
  if(top-rise<2.38 || rise<.8)return profile;
  return {...profile,custom:true,wallTop:top-rise,apron,rise,top};
}

function woodFinish(red,seed) {
  if(red)return 'v|#a24932';
  return ['w|#673e27','w|#785437','w|#48332b'][(seed>>>6)%3];
}

// A thin foundation, an inset pair of wooden doors or shutters and a
// continuous beam under the rafters. No extra obstacle on the approach.
export function timberSide(profile,e,base,H,front,batch,fine,seed) {
  if(e.len<1.06||H<2.15)return;
  const {s,finish,trim,timber,ink,shrine,lacquer}=profile,L=e.len;
  const box=(pool,k,u,offset,y,w,h,d)=>{
    if(w<=0||d<=0||h<=0)return;
    pool.box(k,e.a[0]+e.dx*u+e.nx*offset,base+y+h*.5,e.a[1]+e.dz*u+e.nz*offset,e.dx,e.dz,w*.5,h*.5,d*.5,{bottom:true});
  };
  const half=L*.5;
  const bays=Math.max(1,Math.min(13,front?2*Math.round(Math.max(0,L/(2.65*s)-1)/2)+1:Math.round(L/(2.96*s))));
  const width=L/bays,post=Math.min(.29*s,width*.13),cap=Math.min(.23*s,H*.071);
  const opening=Math.min(3.54,H*.664),lower=.105*s;
  box(batch,trim,half,.045,-.13,L+.08,.17,.164);
  box(batch,finish,half,.063,.017,L+.045,.11,.153);
  box(batch,ink,half,.056,H-cap*2.58,L,.18*s,.153);
  box(batch,finish,half,.095,H-cap*1.97,L+.174,cap,.205);
  box(batch,trim,half,.091,H-cap*.84,L+.19,cap*.8,.284);
  for(let j=0;j<=bays;j++){
    const u=j*width;
    box(batch,finish,u,.056,.075,post,H-.113,post*.94);
    box(fine,'c|#82796c',u,.064,-.19,post*1.2,.24,post*1.13);
    box(fine,'c|#332d29',u,.067,.045,post*1.102,.11*s,post*1.077);
    // Projecting bracket arms. The front ones break up the sill's shadow.
    if(front||j===0||j===bays){
      box(fine,timber,u,.15,H-cap*2.68,post*1.44,.178*s,.33*s);
      box(fine,ink,u,.19,H-cap*1.91,post*.76,.11*s,.59*s);
      box(fine,'c|#d6c6a6',u,.19+.3*s,H-cap*1.92,post*.76,.109*s,.03);
      box(fine,timber,u,.2,H-cap*1.24,post*2.15,.135*s,.306*s);
      if(lacquer)box(fine,'c|#bf9454',u,.22,H-cap*2.91,post*1.06,.04,.032);
    }
    if(j===bays||width<.77)continue;
    const x=u+width/2,w=width-post-.04;
    const entry=front&&Math.abs(j-bays*.5+.5)<.12;
    if(!front&&((seed+j)%3===0||width>6))continue;
    const knee=entry?lower:Math.min(.79,H*.23);
    box(batch,ink,x,.032,knee,w,opening-knee,.053);
    box(batch,trim,x,.092,opening,w+.1,.147*s,.183);
    box(fine,'c|#39291f',x,.089,knee-.04,w,.082*s,.114);
    if(entry){
      const door=Math.min(1.56,w/2);
      for(const sign of [-1,1]){
        const px=x+sign*door*.5;
        box(batch,shrine?trim:finish,px,.078,knee,door-.041,opening-knee,.047);
        for(let k=0;k<4;k++)box(fine,ink,px,.114,knee+(opening-knee)*(.09+k*.268),door-.07,.075*s,.038);
        for(let k=1;k<6;k++)box(fine,ink,px+door*(k/6-.5),.106,knee,.013,opening-knee,.014);
        box(fine,'c|#a88c54',x+sign*.118,.141,1.03,.073,.214,.039);
      }
      box(fine,'c|#d5ccba',x,.126,-.12,w,.121,.197);
      if(shrine&&w>1.3){
        // A rope and paper streamers. No scripture or invented signs.
        const P=t=>[e.a[0]+e.dx*(x+t*w*.46)+e.nx*.215,base+opening-.18+.18*t*t,e.a[1]+e.dz*(x+t*w*.46)+e.nz*.215];
        for(let k=-4;k<4;k++)beam(batch,'c|#c7ab76',P(k/4),P((k+1)/4),.07*s);
        for(const k of [-3,-1,1,3]){
          for(let h=0;h<3;h++)box(fine,'c|#f1eadd',x+k*w*.09+(h%2)*.037,.218,opening-.26-.086*h+.019*k*k,.074,.1,.018);
        }
      }
    }else{
      const shade=(seed+j)%3?'c|#726655':'c|#bbb19b';
      box(batch,shade,x,.064,knee+.036,w-.117,opening-knee-.104,.027);
      const lines=Math.min(17,Math.max(4,Math.round(w/.18)));
      for(let k=0;k<=lines;k++)box(fine,timber,u+post*.5+.036+k*(w-.03)/lines,.097,knee,.039*s,opening-knee,.049);
      for(let k=1;k<4;k++)box(fine,ink,x,.121,knee+(opening-knee)*k/4,w,.04,.044);
    }
    if(front&&H-opening>1.15){
      const y=opening+.218*s,r=Math.min(1.14,H-cap*2.9-y);
      box(batch,ink,x,.033,y,w,r,.04);
      for(let k=0;k<7;k++)box(fine,timber,x+(k-3)*w/7,.083,y,w/21,r,.046);
    }
  }
}

// Keep the long axis and plan of the mapped rectangle. High-quality
// surveyed roof surfaces, edited roofs and polygons with holes bypass this.
export function timberRoof(batch,box,base,p,roofKey){
  const {ux,uz,cx,cz}=box,{apron,wallTop,top,finish,trim,s,shrine}=p;
  const a=box.long*.5+apron,b=box.short*.5+apron;
  const y=base+wallTop-.18*s,high=base+top-.41*s;
  const P=(u,v,h)=>[cx+ux*u-uz*v,h,cz+uz*u+ux*v];
  const bar=(k,u,v,h,x,z,r)=>batch.box(k,...P(u,v,h),ux,uz,x,r,z,{bottom:true});
  const len=shrine?a:Math.max(.17*a,a-.96*b);
  templeRoof(batch,P,{iw:len,id:.001,yTop:high,ow:a,od:b,yEave:y,roofKey,fascia:trim,
    soffit:'w|#433629',hip:'c|#393c3e',tiles:false,lift:Math.min(.52*s,(high-y)*.29),thick:.18*s});
  bar('c|#45484b',0,0,high+.015*s,len+.33*s,.211*s,.166*s);
  bar('c|#252728',0,0,high+.203*s,len+.47*s,.245*s,.043*s);
  for(const side of [-1,1]){
    bar('c|#464748',len*side,0,high+.17*s,.139*s,.342*s,.24*s);
    if(!shrine)continue;
    const u=side*(box.long*.5+.01);
    // A curving gable board is backed by timber. The front wall stays in
    // the original footprint even where the roof projects over a path.
    for(const sign of [-1,1]){
      let last=P(u,0,high);
      for(let i=1;i<=8;i++){
        const q=i/8,v=sign*b*q;
        const next=P(u,v,y+(high-y)*(1-q)*(1-.47*q));
        batch.quad('w|#4b392c',last,next,P(u,v,y-.11),P(u,sign*b*(i-1)/8,y-.11));
        beam(batch,finish,last,next,.115*s);
        last=next;
      }
    }
    bar(trim,u,0,y+(high-y)*.46,.082*s,.094*s,(high-y)*.49);
    bar(finish,u,0,y+.031,.084*s,b,.116*s);
  }
}
