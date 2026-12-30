import {beam,drum} from '../landmark-builders.js';

// Local x runs along the front of the building. Local z points out of
// the entrance. Distances and member sections are in metres.
export function frame(m,tools,datumY) {
  const {site, surface, batch, detailed}=tools;
  const theta=m.facing*Math.PI/180, ux=-Math.cos(theta), uz=-Math.sin(theta);
  const x=site.x,z=site.z;
  const xy=(u,v)=>[x+u*ux-v*uz,z+u*uz+v*ux];
  const grade=(u,v)=>surface.heightAt(...xy(u,v));
  const base=Number.isFinite(datumY)?datumY:grade(0,m.datum||0);
  site.datum=base;
  const pt=(u,v,y)=>[x+ux*u-uz*v,base+y,z+uz*u+ux*v];
  const block=(k,u,v,y,w,d,h,tile=2.55,caps=true)=>{
    if(w>0 && d>0 && h>0)
      batch.box(k,...pt(u,v,y+h*.5),ux,uz,w*.5,h*.5,d*.5,{bottom:caps,top:caps,uvScale:tile});
  };
  // Suppress only the cap faces buried in a socket or adjoining drum.
  // The outer shell, normal, shadow and collision radius stay unchanged.
  const pole=(k,u,v,lo,hi,r,R=r,n=12,turn=0,bottom=true,top=true)=>{
    const [a,b]=xy(u,v);
    drum(batch,k,a,b,base+lo,base+hi,r,R,n,{bottom,top,turn:turn+theta});
  };
  const rod=(k,p,q,w)=>beam(batch,k,pt(...p),pt(...q),w);
  const face=(k,a,b,c,d,uv,tint)=>batch.quad(k,pt(...a),pt(...b),pt(...c),pt(...d),uv,tint);
  const tri=(k,a,b,c)=>batch.tri(k,pt(...a),pt(...b),pt(...c));
  const solid=(u,v,r,h)=>{
    const [px,pz]=xy(u,v);
    surface.solids.as('post').circle(px,pz,r,h,grade(u,v));
  };
  const bay=(u,v,lo,w,h,sign=1,seed=0,lit=28)=>{
    const a=u-sign*w*.5,b=u+sign*w*.5;
    tools.glaze(pt(a,v,lo),pt(b,v,lo),pt(b,v,lo+h),pt(a,v,lo+h),
      [-uz*sign,0,ux*sign],{seed,share:lit,cells:[8,9,9,10,13,15]});
  };
  // Suppress inferred utilities in the forecourt without removing map features.
  if(m.quiet)(tools.scene.quiet||=[]).push({x,z,r:m.quiet});
  if(site.anchor) tools.replace(site.anchor);
  return {base,xy,pt,grade,block,pole,rod,face,tri,bay,solid,detailed};
}

export function slopingBand(f,k,a,b,width,depth) {
  const nx=b[1]-a[1],nz=a[0]-b[0], m=Math.hypot(nx,nz);
  if (m<1e-5) return;
  const at=(p,i,j)=>[p[0]+nx*width*i/(m*2),p[1]+nz*width*i/(m*2),p[2]+depth*j/2];
  for(const s of [-1,1]){
    f.face(k,at(a,s,-1),at(b,s,-1),at(b,s,1),at(a,s,1),[0,0,m/2,depth/2]);
    f.face(k,at(a,-1,s),at(b,-1,s),at(b,1,s),at(a,1,s),[0,0,m/2,width/2]);
    const p=s>0?b:a;
    f.face(k,at(p,-1,-1),at(p,1,-1),at(p,1,1),at(p,-1,1));
  }
}
