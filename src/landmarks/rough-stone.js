// Individual stonework for the walkable face of a battered castle wall.
// The survey still fixes the outline, total height and base. Surface relief
// is decorative and stays within the normal clearance of a walking avatar.
import {rng,hash2} from '../geo.js';

const mix=(a,b,t)=>a+(b-a)*t;
export function stoneCourseCount(base){
  return Math.min(36,Math.max(1,Math.round(base/.84)));
}
export function laidStone(batch,stone,face,A,O,base,lean,side,seed){
  const random=rng(hash2(seed,side+17)), rows=stoneCourseCount(base);
  const height=base/rows;
  let n=0;
  const depth=(x,y)=>face(side,x*(A+lean(y)),O+lean(y),y);
  // The bed shared by the two courses undulates slightly. Use one function
  // per bed, including along slanted sides, so there are no open seams.
  function bed(row,u) {
    if(!row||row===rows)return height*row;
    return height*(row+.117*Math.sin(1.79*row+.23*seed)+
      .078*Math.sin(.823*u*A+row*2.19)+.043*Math.sin(3.71*u*A+row*1.78));
  }
  for(let j=0;j<rows;j++){
    const w=A+lean(height*(j+.5));
    const count=Math.min(96,Math.max(2,Math.round(w*2/(.89+.46*random()))));
    const cut=[0],leaning=[0];
    for(let i=0;i<count;i++){
      // Interlocking quoins, long and short stones alternate at the corner.
      const corner=i===0||i===count-1;
      const long=(j+side+(i===0?1:0))%2;
      cut.push(cut[i]+(corner?(long?1.58:.82):.45+random()*1.19));
      leaning.push(i===count-1?0:(random()-.5)*.36);
    }
    const u=cut.map(t=>2*t/cut[count]-1);
    // A continuous, shadowed backing is needed at narrow joints and corners.
    const back=(q,r)=>depth(q,height*r);
    batch.quad('c|#474643',back(1,j),back(-1,j),back(-1,j+1),back(1,j+1));
    function section(i,p,q,off){
      const a=mix(u[i],u[i+1],p)+mix(leaning[i],leaning[i+1],p)*(q-.5)/w;
      const y=mix(bed(j,a),bed(j+1,a),q);
      // Close the seam between battered walls at the corners.
      return face(side,a*(A+lean(y))+off*(a<-.82?-1:a>.82?1:0)*Math.max(0,(Math.abs(a)-.82)/.18),O+lean(y)+off,y);
    }
    for(let i=0;i<count;i++){
      const rock=stone+(j===0||j<3&&random()<.32?'|damp':'|rock');
      const width=w*(u[i+1]-u[i]),tone=.58+.54*random();
      const h=.044+.094*random(), root=.73+.27*Math.min(1,j/2);
      const chip=()=>.051+random()*.278;
      const uvX=random(),uvY=random();
      // An eight-cornered outline with chips. The face and bevel share
      // vertices and texture space, so the grain continues round an edge.
      const outline=[[chip(),0],[1-chip(),0],[1,chip()],[1,1-chip()],
        [1-chip(),1],[chip(),1],[0,1-chip()],[0,chip()]];
      const vert=(p,q,d,k)=>({
        pos:section(i,p,q,d),
        uv:[uvX+p*width/1.85,uvY-q*height/1.85],
        color:tone*k*mix(root,1,q)
      });
      const front=[],backEdge=[];
      const tri=(a,b,c)=>batch.tri(rock,a.pos,b.pos,c.pos,a.uv,b.uv,c.uv,[a.color,b.color,c.color]);
      const centre=vert(.32+random()*.36,.35+random()*.29,h+.02+random()*.028,1);
      for(const [p,q] of outline){
        const d=.021+.072*random();
        front.push(vert(mix(p,.5,d),mix(q,.5,d*1.36),h*(.66+.49*random()),.79+.18*random()));
        backEdge.push(vert(mix(p,.5,.014),mix(q,.5,.013),-.024,.38));
      }
      for(let t=0;t<8;t++){
        const k=(t+1)%8;
        tri(centre,front[t],front[k]);
        tri(front[k],front[t],backEdge[t]);tri(front[k],backEdge[t],backEdge[k]);
      }
      // Rough smaller chinking stones in the large notches at the beds.
      if(i && random()<.68){
        const r=.064+.071*random(),v=random()<.5?.02:.98;
        const a=vert(0,v,h*.88,.75);
        const b=vert(-r,v,.012,.36),c=vert(-.02,v-.084,.027,.62);
        const d=vert(r,v-.02,.03,.43),e=vert(.016,v+.11,.032,.69);
        tri(a,b,c);tri(a,c,d);tri(a,d,e);tri(a,e,b);
      }
      n++;
    }
  }
  return n;
}
