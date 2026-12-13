import {rng} from './geo.js';

// Metric coordinates, identical on the full map and both moving detail maps.
export function trench(ctx,seg,width,colour,seed){
  const random=rng(seed), left=[],right=[];
  for(let j=0;j<seg.length;j++){
    const [x,z]=seg[j],a=seg[Math.max(0,j-1)],b=seg[Math.min(seg.length-1,j+1)];
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
    for(const side of [-1,1]){
      const off=side*(width*.5+(random()-.5)*.08);
      (side<0?left:right).push([x-dz*off/l,z+dx*off/l]);
    }
  }
  ctx.save();ctx.setLineDash([]);ctx.beginPath();
  for(const [x,z] of left.concat(right.reverse()))ctx.lineTo(x,z);
  ctx.closePath();ctx.fillStyle=colour;ctx.fill();
  ctx.strokeStyle='rgba(18,17,16,.43)';ctx.lineWidth=.043;ctx.stroke();
  ctx.setLineDash([.69,.09,.13,.17,1.36,.32]);ctx.lineWidth=.017;
  ctx.strokeStyle='rgba(178,159,134,.32)';ctx.stroke();
  ctx.restore();
}

export function ironCover(ctx,x,z,seed){
  const rand=rng(seed);
  ctx.save();ctx.translate(x,z);ctx.rotate(rand()*Math.PI);
  const disc=(r,c)=>{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
  ctx.beginPath();
  for(let j=0;j<28;j++){
    const a=j*Math.PI/14,r=.42+rand()*.064;
    ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  ctx.fillStyle='rgba(35,29,26,.26)';ctx.fill();
  disc(.375,'#363331');disc(.349,'#736e64');disc(.326,'#302e2c');
  disc(.303,'#58564f');disc(.26,'#43423e');
  ctx.fillStyle='#77736a';
  for(let j=0;j<3;j++){
    const n=8+j*6;
    for(let i=0;i<n;i++){
      ctx.rotate(2*Math.PI/n);ctx.fillRect(.065+.064*j,-.017,.04,.034);
    }
  }
  ctx.fillStyle='#262421';for(const u of [-.275,.275])ctx.fillRect(u-.016,-.048,.032,.096);
  ctx.restore();
}
