// Shallow carving in the plane of an elevation. The recessed underside
// and the projection of each leaf remain visible from the stair and in GLB.
const grit='c|#bcb09c',stone='c|#d2c8b5',high='c|#ded4c1',shade='c|#8a8276';
const full=Math.PI*2;
function leaf(f,x,z,y,dx,dy,w,d,colour=stone) {
  const len=Math.hypot(dx,dy),a=-dy*w/len,b=dx*w/len;
  const row=(t,k,h)=>[x+t*dx+a*k,z+d*h,y+t*dy+b*k];
  const base=row(0,0,0),tip=row(1,0,.07),ridge=row(.51,0,1);
  for(const side of [-1,1]){
    const A=row(.28,side*.82,.08),B=row(.63,side,.36),C=row(.75,side*.52,.21);
    f.tri(grit,base,A,ridge);
    f.tri(side<0?colour:high,A,B,ridge);
    f.tri(colour,B,C,ridge);
    f.tri(colour,C,tip,ridge);
  }
}
function mould(f,x,z,y,rx,ry,sizes,segments=18){
  const ring=(r,i,h)=>[x+rx*Math.cos(full*i/segments)*r,z+h,y+ry*Math.sin(full*i/segments)*r];
  for(let j=1;j<sizes.length;j++){
    const [a,h]=sizes[j-1],[b,H,k]=sizes[j];
    for(let i=0;i<segments;i++)f.face(k,ring(a,i,h),ring(a,i+1,h),ring(b,i+1,H),ring(b,i,H));
  }
}
function boss(f,x,z,y,size){
  mould(f,x,z,y,size,size,[[1,-.04],[.86,.055,shade],[.62,.087,high],[.38,.064,stone],[.038,.082,grit]],10);
}
export function windowCarving(f,x,z,wide){
  const width=wide?1.25:.93;
  for(const s of [-1,1]){
    const at=t=>[x+s*t*width,12.53+.79*t*t];
    for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8,[u,h]=at(a),[U,H]=at(b);
      const skew=s*(.07+.055*a);
      leaf(f,u,z-.025,h,U-u+skew,H-h-.139,.091,.11,grit);
      leaf(f,u,z+.021,h,U-u+skew,H-h+.151,.085,.093);
    }
    boss(f,x+s*width*.96,z,13.27,.157);
  }
  mould(f,x,z,13.055,.25,.361,[[1,-.08],[.88,.084,grit],[.69,.111,high],[.57,.057,shade],[.02,.097,stone]],12);
}
export function porticoCarving(f){
  // A recessed cartouche with beaded surround, leaf sprays and scrolls.
  // No invented inscription or institutional mark.
  const z=13.494,y=16.83;
  mould(f,0,z,y,.91,1.014,[[1,-.16],[.86,.087,grit],[.799,.16,stone],[.707,.178,high],
    [.659,.096,shade],[.596,.123,stone],[.02,.14,grit]],28);
  for(let j=0;j<20;j++){
    const a=full*j/20;
    leaf(f,.72*Math.cos(a),z+.074,y+.81*Math.sin(a),.319*Math.cos(a+.211),.321*Math.sin(a+.211),.094,.139);
  }
  for(const s of [-1,1]){
    for(let j=0;j<13;j++){
      const t=j/12,x=s*(.87+2.56*t),h=16.63+.286*Math.sin(t*3.5)-.46*t;
      const width=.23-.11*t;
      leaf(f,x,z-.364,h,s*(.44+.13*t),.74-t*.652,width,.37,grit);
      leaf(f,x,z-.31,h+.07,s*(.35-.13*t),-.66+t*.45,width,.32,stone);
    }
    boss(f,s*1.42,z-.094,y-.17,.248);
  }
  for(const x of [-4.99,-4.41,4.41,4.99]){
    for(let i=0;i<5;i++)f.block(stone,x,13.219,15.72+.168*i,.162,.081,.067);
  }
}
export function acanthus(f,x,v,y) {
  // Two staggered rings curl away from the bell of the capital.
  const at=(a,r,h)=>[x+r*Math.sin(a),v+r*Math.cos(a),y+h];
  for(let i=0;i<12;i++){
    const a=i*full/12;
    for(const j of [0,1]){
      const b=a+j*full/24,r=.435+.098*j,h=.137+.267*j;
      const foot=at(b,r-.032,h),heart=at(b,r+.176,h+.206),tip=at(b,r+.264,h+.31);
      for(const side of [-1,1]){
        const k=side*.164,low=at(b+k,r+.073,h+.133),top=at(b+k*.91,r+.21,h+.348);
        f.tri(grit,foot,low,heart);
        f.tri(stone,low,top,heart);
        f.tri(high,tip,heart,top);
        f.tri(grit,tip,top,at(b,r+.19,h+.399));
      }
    }
  }
  for(const dx of [-1,1])for(const dz of [-1,1]){
    const p=x+dx*.487,w=v+dz*.572;
    mould(f,p,w,y+.776,.172,.142,[[1,-.049*dz],[.813,.114*dz,stone],[.61,.133*dz,high],[.46,.101*dz,shade],[.02,.145*dz,grit]],9);
  }
}
