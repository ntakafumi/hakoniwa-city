// Local art direction only. The outline and height still come from the
// matched map building. Reject clipped outlines and unrelated replacements.
export function frontage(q, type, half) {
  const east = type === 'east-hall', ring = q.b.rings[0], edges = [];
  if (!(q.b.height >= 28 && q.b.height <= 65) || q.b.minHeight > 0 ||
      ring.some(([x,z]) => Math.max(Math.abs(x),Math.abs(z)) >= half-.1)) return [];
  for (let i=0;i<ring.length;i++) {
    const [x,z]=ring[i], [u,v]=ring[(i+1)%ring.length], l=Math.hypot(u-x,v-z);
    if (l < 2) continue;
    const dx=(u-x)/l, dz=(v-z)/l, cx=(x+u)/2, cz=(z+v)/2;
    const sign=Math.sign((cx-q.x)*dz-(cz-q.z)*dx), nx=dz*sign, nz=-dx*sign;
    if (east ? nx>.94 && l>68 && l<125 : nz>.56 && nx>-.45 && l<30)
      edges.push({cx,cz,dx,dz,nx,nz,l});
  }
  const width=edges.reduce((n,e)=>n+e.l,0);
  return (east ? edges.length===1 : width>=17 && width<=49 && edges.length>=2) ? edges : [];
}

export function stationFront(batch, edges, y0, H, type) {
  const east=type==='east-hall', dark='c|#24323c', silver='c|#bcc5c7', stone='g|#cfcac0';
  const length=edges.reduce((sum,e)=>sum+e.l,0);
  // Traverse the folded frontage left to right as seen from the street.
  const ordered=edges.slice().sort((a,b)=>a.cx-b.cx);
  let offset=0;
  for (const {cx,cz,dx,dz,nx,nz,l} of ordered) {
    const box=(mat,a,h,d,w,t,b)=>batch.box(mat,cx+dx*a+nx*d,y0+h,cz+dz*a+nz*d,dx,dz,w/2,t/2,b/2);
    const span=Math.max(1,Math.round(l/(east?6:2.5))), bay=l/span;
    const screen=(a,bottom,top,d,width,u0,u1)=>{
      const sign=dx*nz-dz*nx>0?1:-1;
      const point=(side,h)=>[cx+dx*(a+side*sign*width/2)+nx*d,y0+h,cz+dz*(a+side*sign*width/2)+nz*d];
      batch.quad('cityScreen|'+type,point(-1,top),point(1,top),point(1,bottom),point(-1,bottom),[u0,1,u1,0]);
    };
    // Suspended soffit and fascia. Supports stay flush with the footprint.
    batch.box(dark,cx+nx*.82,y0+4.5,cz+nz*.82,dx,dz,l/2,.175,.84,{bottom:true});
    box(dark,0,.18,.10,l,.36,.22);
    box(silver,0,4.56,1.65,l,.24,.10);
    for(let j=0;j<span;j++){
      const a=(j+.5)*bay-l/2;
      box(dark,a,4.26,.76,.14,.18,1.52);
      box(silver,a,2.2,.09,east?.68:.16,4.4,.25);
      if(east ? j%4===1 : l>9 && j===Math.floor(span/2)){
        for(const side of [-1,1]){
          const door=a+side*bay*.25;
          box(dark,door,1.95,.14,bay*.39,3.9,.28);
          box('mg|#658190',door,1.94,.29,bay*.36,3.64,.05);
          box(silver,door,1.94,.33,.07,3.65,.06);
          box(silver,door,3.1,.33,bay*.36,.08,.06);
        }
      }
      // Each light is recessed between the brackets, under the canopy.
      box('c|#ebe3cb',a+bay*.24,4.314,1.16,bay*.35,.036,.13);
      if(east){
        box(dark,a,2.37,.24,.62,2.95,.10);
        box(j%3?'c|#a54542':'c|#a57856',a,2.37,.30,.52,2.81,.04);
        box(stone,a,(H+6)/2,.23,.55,H-6,.52);
      }
    }
    if(east){
      for(const h of [5.2,9.8,H-3,H]){
        box(stone,0,h,.32,l,.84,.68);
        box(dark,0,h-.49,.28,l,.14,.59);
      }
      for(let i=0;i<3;i++){
        const a=(i-1)*l*.258,w=l*.247;
        box(dark,a,16,.54,w,10,.23);
        screen(a,11.26,20.74,.69,w-.5,i/3,(i+1)/3);
      }
    }else{
      // A folded glass skin in front of the original slab. No copied artwork.
      for(const h of [5,9.6,12,H-5,H])box(dark,0,h,.18,l,.34,.45);
      const bottom=12.2, top=H-5.2;
      box('c|#214153',0,(top+bottom)/2,.24,l,top-bottom,.5);
      screen(0,bottom,top,.51,l,offset/length,(offset+l)/length);
      offset+=l;
      for(let j=0;j<=span;j++)box(silver,j*bay-l/2,(H+5)/2,.3,.09,H-5,.54);
      for(let h=6;h<H-1;h+=3.2)box(dark,0,h,.55,l,.07,.08);
    }
  }
}
