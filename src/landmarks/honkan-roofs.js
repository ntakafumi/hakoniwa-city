// Tokyo National Museum, Honkan. Sections of the 2025 Taito CityGML LOD2
// roof, checked against the 2024 Tokyo ward returns. y=0 is the entrance
// terrace, not the bottom of the light courts. All members are modelled
// in metres. The curved profiles, tile rows and ornaments are estimates.
export function honkanRoofs(f,m,finish) {
  const {block,face,rod,detailed}=f;
  const {tile,ridge,oak,stone,trim,dark}=finish;
  const edge='c|#503328',copper='c|#7f927c',clay='c|#87513b',brass='c|#b48847';

  // Positive v points out of the building. The two slopes have different
  // runs. The last few metres of the main ridge rise toward both ends.
  function cover(x,z,width,front,back,lo,top,end,options={}){
    const {side=false,main=false,porch=false,cross=false}=options;
    const span=width/2,n=main?20:porch?12:8;
    const pt=(a,b,y)=>side?[x-b,z+a,y]:[x+a,z+b,y];
    const steps=detailed&&(main||porch)?[0,.08,.28,.51,.77,1]:[0,.35,.68,1];
    const bend=porch?.44:main?1.41:.63;
    const capHeight=main?.64:side&&!porch?.58:.24;
    const h=(a,t,backSlope=false)=>{
      const u=Math.abs(a/span),rise=end*Math.pow(u,3.6);
      const edgeHeight=main&&backSlope?lo+1.97:lo;
      return edgeHeight+(top-edgeHeight)*Math.pow(1-t,porch?1.33:main&&backSlope?1.07:1.17)+rise*(1-t)+bend*Math.pow(u,6)*t;
    };
    const profile=(a,b)=>h(a,Math.min(1,Math.abs(b)/(b<0?back:front)),b<0);
    for(let s of [-1,1]){
      const reach=s===1?front:back;
      for(let i=0;i<n;i++){
        const a=span*(i*2/n-1)*s,b=span*((i+1)*2/n-1)*s;
        const p=(u,t,dh=0,offset=0)=>pt(u,s*(reach*t+offset),h(u,t,s<0)+dh);
        for(let j=1;j<steps.length;j++){
          const r=steps[j-1],t=steps[j];
          face(tile,p(a,t),p(b,t),p(b,r),p(a,r),[a*.5,reach*t*.48,b*.5,reach*r*.48]);
        }
        face(edge,p(a,1,-.31),p(b,1,-.31),p(b,1),p(a,1));
        face(oak,p(a,1,-.31),p(a,1,-.56,-2.57),p(b,1,-.56,-2.57),p(b,1,-.31));
        face(ridge,p(a,0,.02,.21),p(b,0,.02,.21),p(b,0,capHeight,.21),p(a,0,capHeight,.21));
        if(s>0)face(clay,p(a,0,capHeight,.21),p(b,0,capHeight,.21),p(b,0,capHeight,-.21),p(a,0,capHeight,-.21));
        if(!detailed||(!main&&!porch))continue;
        if(main){
          // Separate the raised top course from the pitched tile plane.
          face(clay,p(a,0,.39,.242),p(b,0,.39,.242),p(b,0,.52,.242),p(a,0,.52,.242));
        }
        rod(copper,p(a,1,-.27,.034),p(b,1,-.27,.034),.066);
        rod(dark,p(a,1,-.37,-.16),p(b,1,-.37,-.16),.085);
      }
      // Closed gable ends. The partial cross gable meets the entrance
      // roof along its valleys. Keep all triangles outside the tympanum.
      for(let j=1;j<steps.length;j++){
        const r=steps[j-1],t=steps[j],d=s*reach;
        for(let e of [-1,1]){
          if(cross&&e<0)continue;
          const a=span*e;
          const cap=(t,y,dx=0)=>pt(a+dx*e,d*t,y);
          const A=cap(r,lo-.77,-.19),B=cap(t,lo-.77,-.19);
          const C=cap(t,h(a,t,s<0)-.21,-.19),D=cap(r,h(a,r,s<0)-.21,-.19);
          const paint=porch?oak:stone;
          if(e*s>0)face(paint,A,D,C,B,[r*reach/2,0,t*reach/2,1.75]);
          else face(paint,B,C,D,A,[t*reach/2,0,r*reach/2,1.75]);
          if(!detailed&&!cross)continue;
          rod(ridge,cap(r,h(a,r,s<0)-.04),cap(t,h(a,t,s<0)-.04),.26);
          if(porch||main){
            rod(trim,cap(r,h(a,r,s<0)-.29,.04),cap(t,h(a,t,s<0)-.29,.04),.128);
            rod(edge,cap(r,h(a,r,s<0)-.53,-.12),cap(t,h(a,t,s<0)-.53,-.12),.28);
          }
        }
      }
      if(!detailed||(!main&&!porch))continue;
      // A dark strip under the round end of each tile. Use narrow faces
      // on the front eave in place of full cylinders for distant rows.
      const count=Math.round(width/(main?.39:.263));
      for(let i=0;i<count;i++){
        const a=(i+.5)*width/count-span;
        if(!cross&&porch&&s===1&&Math.abs(a+x)<6.94)continue;
        const r=(porch?.089:.111)*s,t=main?.89:.81;
        face(clay,pt(a-r,s*(reach+.046),h(a,1,s<0)+.01),pt(a,s*(reach+.048),h(a,1,s<0)+.099),
          pt(a,s*reach*t,h(a,t,s<0)+.089),pt(a-r,s*reach*t,h(a,t,s<0)+.012));
        face(edge,pt(a,s*(reach+.048),h(a,1,s<0)+.099),pt(a+r,s*(reach+.046),h(a,1,s<0)+.01),
          pt(a+r,s*reach*t,h(a,t,s<0)+.012),pt(a,s*reach*t,h(a,t,s<0)+.089));
        if(i%2||s<0||side)continue;
        const v=z+front,y=h(a,1);
        block(oak,x+a,v-.79,y-.491,.133,1.254,.195);
        block(copper,x+a,v-.158,y-.496,.146,.043,.17);
      }
    }
    return profile;
  }

  // Main hall. The measured centre is lower than the upturned ridge
  // ends. Do not scale the portico, its windows or stairs with this roof.
  const main=cover(0,23.66,95.75,10.88,7.8,21.62,m.height-1.93,1.29,{main:true});
  block(stone,0,17.25,21.21,95.89,2.67,1.91,3.38);
  block(trim,0,16.36,22.87,95.99,1.21,.43);
  block(oak,0,16.77,23.23,96.02,1.95,.263);
  block(edge,0,32.29,20.738,96.13,1.28,.224);
  for(const s of [-1,1]){
    cover(s*48.68,-5.84,56.92,7.62,7.62,21.79,26.19,.57,{side:true});
    cover(s*44.05,-35.78+.30*s,28.4,8.49,8.08,21.76,26.61,.56);
    cover(s*52.24,23.1,11.43,9.06,6.86,21.63,26.41,.64);
    // The stone piers actually carry the eave. One end plate per bay.
    for(let j=0;j<12;j++){
      const x=(2.01+j*3.92)*s,y=main(x,10.79);
      block(oak,x,32.96,y-.776,.47,2.36,.42);
      if(detailed){
        block(edge,x,33.43,y-.909,.61,1.11,.207);
        block(copper,x,34.158,y-.751,.39,.045,.33);
      }
    }
  }
  cover(0,-35.60,60.47,4.47,7.1,16.31,20.01,.35);

  // Low tiled porte-cochere. The long ridge and the front-facing gable
  // are independent roofs. Their actual returns meet above the doors.
  block(stone,0,37.28,6.29,22.17,7.81,3.21,3.13);
  block(trim,0,37.28,9.398,22.394,7.894,.25);
  block(copper,0,37.28,9.636,22.455,7.944,.12);
  block(stone,0,37.28,9.71,6.413,7.912,.91);
  block(copper,0,37.28,10.615,6.484,8.024,.161);
  cover(0,42.48,30.18,7.33,7.12,7.37,11.59,.24,{porch:true});
  const cap=cover(0,46.245,8.57,6.86,6.86,7.46,11.88,.19,{side:true,porch:true,cross:true});
  block(oak,0,50.245,7.08,13.89,.498,.438);
  block(edge,0,50.426,7.06,14.14,.197,.157);
  for(let k=-7;k<=7;k++){
    const x=.82*k,y=cap(4.285,x)-.6;
    block(oak,x,50.412,7.39,k===0?.434:.151,.158,y-7.39);
  }
  if(detailed){
    for(const y of [7.68,8.16,8.95])block(edge,0,50.48,y,(11.89-y)*2.37,.177,.134);
    block(copper,0,50.524,9.43,1.23,.22,.2);
    // Low-relief bosses and the overlapping horizontal battens. These are
    // visual interpretations. The museum documents distinct end tiles.
    const boss=(x,z,y,r)=>{
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
        const p=(a,u,h)=>[x+r*Math.cos(a)*u,z+h*r,y+r*Math.sin(a)*u];
        face(copper,p(a,1,0),p(b,1,0),p(b,.73,.21),p(a,.73,.21));
        f.tri(i%2===0?brass:clay,p(a,.73,.21),p(b,.73,.21),[x,z+.37*r,y]);
      }
    };
    boss(0,50.57,9.96,.331);
    for(const e of [-1,1])for(const a of [1.64,3.28,4.92])boss(a*e,50.558,8.165,.117);
    block(ridge,0,50.43,11.73,.63,.61,.511);
    for(let j=0;j<3;j++)block(edge,0,50.534,11.83+j*.15,1.02-j*.173,.47,.112);
    boss(0,50.771,12.04,.176);
    for(const s of [-1,1]){
      block(copper,s*6.67,50.52,7.18,.441,.123,.235);
      rod(ridge,[s*.19,50.72,11.96],[s*.517,50.61,12.35],.158);
    }
  }
}
