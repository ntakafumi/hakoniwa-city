import {registerBuilder} from '../landmarks.js';
import {frame,slopingBand} from './construction.js';

// The slats run along chords of two rotated circles. Each slat is
// straight. Their envelope pinches at the waist like a hand drum.
registerBuilder('drum-gate',(m,tools)=>{
  const f=frame(m,tools),{block,pole,solid,rod,grade,base,face,detailed}=f;
  const timber='w|#964129',iron='c|#3d3733',cap='c|#554b40',warm='nl|#ff812c|.36|#994b31';
  const H=m.height, low=H-3.07, radius=2.58,sep=6.62;
  for(const side of [-1,1]){
    const u=sep*side,foot=grade(u,0)-base;
    pole('g|#999389',u,0,foot-.62,foot+.42,radius+.2,radius+.2,32);
    pole('c|#d0c9b9',u,0,foot+.42,foot+.54,radius+.26,radius+.26,32);
    pole(iron,u,0,foot+.54,foot+.61,radius+.15,radius+.15,32);
    pole(iron,u,0,foot+.57,low,.32,.32,14);
    solid(u,0,radius+.23,low);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, b=a+side*2.26;
      const x=u+Math.cos(a)*2.34,z=Math.sin(a)*2.34;
      const r=u+Math.cos(b)*2.9,s=Math.sin(b)*2.9;
      const P=[x,z,foot+.63],Q=[r,s,low+.03];
      rod(i%3?timber:warm,P,Q,.325);
      if(detailed){
        block(cap,x,z,foot+.59,.405,.404,.255);
        block(iron,x,z,foot+.59,.49,.49,.056);
        for(const t of [.08,.94]){
          const px=x+(r-x)*t,pz=z+(s-z)*t,y=P[2]*(1-t)+Q[2]*t;
          pole('c|#a39b83',px,pz,y-.048,y+.048,.262,.262,8);
        }
      }
    }
    for(let i=-2;i<=2;i++){
      const v=i*1.42;
      block(timber,u,v,low-.31,7.28,.39,.61);
      block(warm,u,v,low+.25,8.33,.39,.38);
      rod(timber,[u+side*.7,v*.59,low-2.6],[u+side*3.27,v,low-.15],.37);
    }
  }
  // Slightly upturned weathering cap, three laminated fascia bands,
  // deep soffit and closely spaced cross rafters.
  const y=t=>H-1.68+1.62*Math.abs(t/11.42)**2.42;
  const count=detailed?32:16;
  for(let i=0;i<count;i++){
    const a=22.84*i/count-11.42,b=22.84*(i+1)/count-11.42;
    const L=4.78;
    for(const [k,o] of [['u|#494740',0],[timber,-.36]]){
      face(k,[a,-L,y(a)+o],[a,L,y(a)+o],[b,L,y(b)+o],[b,-L,y(b)+o],[i*.32,0,(i+1)*.32,4]);
    }
    for(const side of [-1,1])for(const [k,v,h,t] of [
      [cap,L+.09,0,.137],[warm,L-.03,-.173,.225],[timber,L-.44,-.56,.26]]){
      slopingBand(f,k,[a,v*side,y(a)+h],[b,v*side,y(b)+h],.21,t);
    }
    if(i%2===0 || detailed)block(timber,a,0,y(a)-.72,.17,9.68,.4);
    for(const v of [-3.42,-1.8,0,1.8,3.42])slopingBand(f,warm,
      [a,v,y(a)-.93],[b,v,y(b)-.93],.38,.58);
  }
  for(const k of [-1,1])block(cap,k*11.39,0,y(11.4)-.39,.13,9.76,.47);
});

// A spherical cap cut to the plan of the concourse. The frame count is
// reduced for real-time drawing, with an open centre and glazed side bays.
registerBuilder('canopy-shell',(m,tools)=>{
  const f=frame(m,tools),{face,rod,pole,grade,solid,base,detailed}=f;
  const edge='c|#70797d',steel='c|#b5bfc0',white='c|#d8dbd7',glass='cg|#9cbac3';
  const elevation=(u,v)=>m.height+Math.sqrt(Math.max(0,m.curvature**2-u*u-(v+6)**2))-m.curvature;
  const bays=[[-32.9,42.3],[-25,42.3],[-22,40],[-19,32],[-16,26],[-12,21.6],[-8,18.1],[-4,15.9],[0,14.4],[4,13.8],[32.65,13.75]];
  const cross=v=>{
    const i=bays.findIndex(([z])=>v<=z);
    if(i<=0)return (i<0?bays.at(-1):bays[0])[1];
    const [a,t]=bays[i-1],[b,s]=bays[i];
    return t+(s-t)*(v-a)/(b-a);
  };
  const rows=detailed?23:14,cols=detailed?14:10;
  const point=(i,j)=>{
    const v=-32.8+65.34*i/rows, u=cross(v)*(j/cols*2-1)-.8;
    return [u,v,elevation(u,v)];
  };
  const down=(p,t)=>[p[0],p[1],p[2]-t];
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const a=point(i,j);
    if(j<cols)rod(i%3===0?white:steel,a,point(i,j+1),i%3===0?.144:.08);
    if(i<rows)rod(steel,a,point(i+1,j),j===0||j===cols?.29:.105);
    if(i===rows||j===cols)continue;
    const b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
    face(glass,a,b,c,d);
    if((i+j)%2===0)rod(white,a,c,.092);
    else rod(white,b,d,.092);
    if(i%3===0){
      rod(edge,down(a,1.15),down(d,1.15),.105);
      rod(steel,j%2===0?down(a,1.15):a,j%2===0?d:down(d,1.15),.083);
    }
  }
  for(const j of [0,cols])for(let i=0;i<=rows;i++){
    const a=point(i,j),[u,v,y]=a, g=grade(u,v)-base;
    if(i<rows){
      const b=point(i+1,j);
      face(glass,a,b,[b[0],b[1],4.98],[u,v,4.98]);
      for(let h=5;h<y-1.1;h+=3.2)rod(steel,[u,v,h],[b[0],b[1],Math.min(b[2],h)],.098);
    }
    rod(white,a,[u,v,5],.145);
    if(i%4===0||i===rows){
      pole(steel,u,v,g-.3,y,.37,.23);
      pole(edge,u,v,g-.13,g+.8,.48);
      solid(u,v,.48,y-g);
      rod(white,[u,v,y*.48],point(i,j===0?2:cols-2),.31);
    }
  }
  for(let j=0;j<cols;j++){
    const a=point(rows,j),b=point(rows,j+1);
    face(glass,a,b,[b[0],b[1],6.1],[a[0],a[1],6.1]);
    rod(white,a,[a[0],a[1],6.1],.118);
    for(let h=6.1;h<m.height-9;h+=2.73)
      rod(white,[a[0],a[1],h],[b[0],b[1],h],.112);
  }
});
