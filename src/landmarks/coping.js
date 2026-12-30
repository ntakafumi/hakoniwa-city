// A closed ring of mitred, chamfered capstones above the waterline.
// Compute the offset once per corner, not independently for each straight
// run. Small mortar joints cross the top at regular stone lengths.
export function coping(batch,ring,level,random){
  const points=ring.filter(([x,z],i)=>{
    const [a,b]=ring[(i+ring.length-1)%ring.length];
    return Math.hypot(x-a,z-b)>.035;
  });
  if(points.length<3)return;
  const count=points.length;
  const edges=points.map(([x,z],i)=>{
    const [a,b]=points[(i+1)%count],len=Math.hypot(a-x,b-z);
    return {x,z,dx:(a-x)/len,dz:(b-z)/len,len};
  });
  for(let i=0;i<count;i++){
    const p=edges[(i+count-1)%count],e=edges[i];
    const s=1/Math.max(.5,1+p.dx*e.dx+p.dz*e.dz);
    e.nx=-(p.dz+e.dz)*s;e.nz=(p.dx+e.dx)*s;
  }
  const k='course|copestone',joint='c|#524c3a';
  const cap=[[-.381,-.43,.42],[-.381,.071,.56],[-.382,.139,.75],
    [-.414,.141,.71],[-.414,.328,.97],[-.388,.357,1.04],
    [.388,.357,1.04],[.414,.328,.97],[.414,.141,.71],
    [.382,.139,.75],[.381,.071,.56],[.381,-.43,.42]];
  for(let i=0;i<count;i++){
    const e=edges[i],b=edges[(i+1)%count];
    const n=Math.max(1,Math.round(e.len/1.52));
    const section=(j,side,y,width=1)=>{
      const t=j/n;
      if(j===0||j===n){
        const q=j===0?e:b;
        return [q.x+q.nx*side*width,level+y,q.z+q.nz*side*width];
      }
      return [e.x+(b.x-e.x)*t-e.dz*side*width,level+y,e.z+(b.z-e.z)*t+e.dx*side*width];
    };
    for(let j=0;j<n;j++){
      const shade=.8+random()*.22,offset=random()*2;
      const h=(random()-.5)*.008;
      for(let a=1;a<cap.length;a++){
        const [l,y,t]=cap[a-1],[r,y2,s]=cap[a];
        const depth=Math.hypot(l-r,y-y2);
        batch.quad(k,section(j,l,y+h),section(j,r,y2+h),section(j+1,r,y2+h),section(j+1,l,y+h),
          [offset,.173,offset+depth*.72,.173+e.len/n*.62],[t*shade,s*shade,s*shade,t*shade]);
      }
      const A=(side,y,d)=>{
        const [x,t,z]=section(j,side,y);return [x+d*e.dx,t,z+d*e.dz];
      };
      batch.quad(joint,A(-.391,.362,-.009),A(.391,.362,-.009),A(.391,.362,.009),A(-.391,.362,.009));
      for(const s of [-1,1])batch.quad(joint,A(.416*s,.142,-.009),A(.416*s,.142,.009),
        A(.416*s,.333,.009),A(.416*s,.333,-.009));
    }
  }
}

