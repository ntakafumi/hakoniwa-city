import {registerBuilder} from '../landmarks.js';
import {frame,slopingBand} from './construction.js';

// Two tapered bundles wind around a catenary-like centre line. Surface
// ridges follow the strand instead of the world axis.
function shimenawa(f,span,v) {
  const {block,rod,pole,face,detailed}=f;
  const twine='c|#b08a4f', dark='c|#866740', paper='c|#f9f4e4';
  const n=detailed?112:64, sections=detailed?12:8;
  const center=t=>5.93+.99*t*t;
  const width=t=>.21+.66*Math.pow(Math.max(0,1-t*t),.55);
  for(const side of [-1,1]){
    const where=(t,angle,thick=1)=>{
      const a=t*Math.PI*3.15, s=width(t);
      const y=.42*s*side*Math.sin(a)+.563*s*Math.cos(angle)*thick;
      return [t*span*.5-y*2*t/span,v+s*(.42*side*Math.cos(a)+.563*Math.sin(angle)*thick),center(t)+y];
    };
    for(let i=0;i<n;i++){
      const p=i*2/n-1,q=(i+1)*2/n-1;
      for(let j=0;j<sections;j++){
        const a=j*2*Math.PI/sections,b=(j+1)*2*Math.PI/sections;
        face(side===1?'w|#ccad70':'w|#b59158',where(p,a),where(q,a),where(q,b),where(p,b),[i*.089,j*.254,(i+1)*.089,(j+1)*.254]);
        if(detailed&&j%2===0)
          rod(j%3===0?twine:'c|#dec083',where(p,a+p*1.5,1.01),where(q,a+q*1.5,1.01),.024);
      }
    }
  }
  for(const k of [-1,0,1]){
    const u=k*span*.257,y=center(k*.514);
    pole(dark,u,v,y-1,y-.5,.32,.29,20);
    pole(twine,u,v,y-2.62,y-.97,.78,.31,28);
    pole('c|#e4c380',u,v,y-2.67,y-2.62,.76,.78,28);
    for(let j=0;j<4;j++)pole(j%2?dark:twine,u,v,y-.94+j*.071,y-.88+j*.071,.38,.38,20);
    for(let j=0;j<(detailed?52:22);j++){
      const a=j*2.4,c=Math.cos(a),s=Math.sin(a);
      rod(j%3===1?'c|#e3c482':'c|#967344',[u+c*.335,v+s*.335,y-.965],
        [u+c*.789,v+s*.789,y-2.62-.068*Math.sin(j*19)],.023);
    }
    for(const sign of [-1,1])
      rod(twine,[u-.07,v+.355*sign,y-.84],[u+.064,v+.91*sign,y+.48],.111);
  }
  for(const k of [-1,1]) {
    const u=k*span*.13, y=center(.26)-.42;
    for(let j=0;j<5;j++){
      const a=u+(j%2)*.16,b=u+((j+1)%2)*.16,z=v+.448+j*.015,h=y-j*.286;
      face(paper,[a-.144,z,h],[a+.144,z,h],[b+.144,z+.012,h-.292],[b-.144,z+.012,h-.292]);
    }
    block(twine,k*span*.49,v,6.87,.32,.78,.2);
  }
}

registerBuilder('kagura-hall',(m,tools)=>{
  const f=frame(m,tools);
  const {face,rod,block,pole,solid,grade,base,tri,detailed}=f;
  const wood='w|#5d3f2c',beam='w|#825839',cedar='w|#a0784b',ink='c|#332d27',
    green='u|#587368',under='w|#795330',stone='g|#c6bfae',bronze='c|#826344';
  // Set the doors back behind the covered worship space.
  block(stone,0,-3.2,-1.5,33.7,51.2,2.05);
  block('w|#473125',0,-3.2,.55,33.35,50.8,8.8);
  block(under,0,-3.2,8.85,34.65,51.9,.59);
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      const d=-28.1+4.54*j;
      block(beam,16.8*s,d,.32,.45,.49,8.9);
      if(j<11) {
        block('p|#deceb4',16.71*s,d+2.27,5.5,.24,4.15,2.32);
        for(let k=0;k<5;k++)block(ink,16.92*s,d+.61+k*.81,5.57,.13,.089,2.19);
      }
    }
    for(const u of [4.7,12.84]) {
      pole(wood,s*u,22.57,.32,9.45,.41);
      pole(stone,s*u,22.57,-.65,.41,.54);
    }
  }
  for(let j=-4;j<=4;j++){
    const u=j*3.34;
    block(ink,u,22.38,.57,3.27,.27,6);
    block(beam,u,22.56,.55,3.36,.2,.4);
    block('c|#a18a66',u,22.56,1.14,3.14,.16,4.54);
    for(let i=-5;i<=5;i++)block(wood,u+i*.29,22.69,1.12,.085,.09,4.61);
    for(const y of [1.1,2.15,3.2,4.5,5.8])block(beam,u,22.75,y,3.39,.14,.115);
  }
  const roof=(width,back,front,eave,rise,step,over)=>{
    const y=a=>eave+rise*(1-Math.abs(a)/width)**1.24;
    const pieces=12;
    for(const side of [-1,1]){
      for(let j=0;j<pieces;j++){
        const u=side*width*j/pieces,v=side*width*(j+1)/pieces,gu=y(u),gv=y(v);
        for(const [key,d] of [[green,0],[under,-.38]])
          face(key,[u,back,gu+d],[v,back,gv+d],[v,front,gv+d],[u,front,gu+d],[j*.629,0,(j+1)*.629,(front-back)*.44]);
        for(const end of [front,back]){
          slopingBand(f,wood,[u,end,gu-.4],[v,end,gv-.4],.44,.78);
          slopingBand(f,green,[u,end,gu-.15],[v,end,gv-.15],.49,.38);
          slopingBand(f,cedar,[u,end,gu-.72],[v,end,gv-.72],.46,.082);
          face(under,[u,end+(end===back?over:-over),gu-.37],[v,end+(end===back?over:-over),gv-.37],
            [v,end+(end===back?over:-over),eave-.79],[u,end+(end===back?over:-over),eave-.79]);
        }
        if(detailed)for(let q=0;q<(front-back)/step;q++){
          const d=back+q*step;
          if(j===0 || j===5 || j===11)rod(beam,[u,d,gu-.46],[v,d,gv-.46],.158);
        }
      }
      block(wood,side*width,(front+back)/2,eave-.66,.38,front-back,.64);
      block(green,side*width,(front+back)/2,eave-.15,.54,front-back,.185);
      for(let a=.74;a<width;a+=.86){
        const u=a*side;
        block(beam,u,front-over*.47,y(u)-.76,.19,over,.33);
        block(bronze,u,front-.31,y(u)-.77,.195,.12,.362);
        rod(ink,[u,front,y(u)+.024],[u,back,y(u)+.024],.04);
      }
    }
    block(green,0,(front+back)*.5,eave+rise-.18,.92,front-back+1.18,.66);
    block(bronze,0,(front+back)*.5,eave+rise+.43,.96,front-back+1.26,.096);
  };
  roof(18.9,-31.8,25.1,9.4,m.height-9.95,.81,2.2);
  roof(12.25,17.44,36.52,8.56,6.54,.63,3.8);
  for(const s of [-1,1]){
    for(const v of [25.8,33.1]){
      const u=s*7.14,heel=grade(u,v)-base;
      pole(stone,u,v,heel-.73,heel+.39,.86,.79,18);
      pole(wood,u,v,heel+.39,8.41,.631,.568,22);
      pole(bronze,u,v,heel+.41,heel+.58,.64,.64,22);
      for(let n=0;n<3;n++){
        block(beam,u,v,7.59+n*.48,1.58+n*.5,1.82+.41*n,.36);
        block(cedar,u,v,7.94+n*.48,1.43+n*.5,1.65+.41*n,.14);
      }
      solid(u,v,.796,8.65);
    }
    block(beam,s*7.14,28.68,8.177,.61,15.23,.79);
    rod(wood,[s*7.14,33.13,7.71],[s*4.36,33.13,9.56],.45);
    rod(beam,[s*7.14,33.13,9.02],[s*7.14,33.13,10.36],.382);
    rod(beam,[s*3.21,33.13,9.02],[s*3.21,33.13,12.6],.337);
  }
  for(const y of [7.58,8.83,9.7])block(wood,0,33.09,y,y<9?17.98:15.84,.78,.54);
  // Recessed triangle of coloured glazing under the king post.
  for(let i=-9;i<9;i++){
    const a=i*.416,b=(i+1)*.416;
    const h=t=>13.62-.802*Math.abs(t);
    const key=['c|#9a583b','c|#c18b42','nl|#ffc957|.28|#c3ae72','c|#534e43'][Math.abs(i)%4];
    face(key,[a,32.98,10.41],[b,32.98,10.41],[b,32.98,h(b)],[a,32.98,h(a)]);
    rod(ink,[a,33.02,10.41],[a,33.02,h(a)],.058);
  }
  tri(bronze,[-.31,33.04,11.53],[0,33.04,12.62],[.31,33.04,11.53]);
  for(const k of [-1,1])rod(wood,[0,33.14,13.86],[4.46*k,33.14,10.32],.31);
  shimenawa(f,m.rope,34.1);
});
