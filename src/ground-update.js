// Both detail levels use the same pixel dimensions. Share one spare canvas
// and keep the active image and its world-space rectangle together.
export function groundUpdates(levels,paint,now=()=>performance.now()){
  let spare=null,pending=null;
  return (focus,dt=0)=>{
    if(!focus)return;
    const distance=at=>at?Math.max(Math.abs(focus.x-at[0]),Math.abs(focus.z-at[1])):Infinity;
    if(pending&&distance(pending.at)>pending.level.span*.095)pending=null;

    // A jump outside the safe margin must not wait for an old paint job.
    const urgent=levels.find(l=>distance(l.at)>=l.span*.29);
    const level=urgent||pending?.level||levels.find(l=>distance(l.at)>=l.span*.2);
    if(!level)return;
    const {span,canvas}=level;
    if(urgent)pending=null;
    if(!pending){
      const at=[focus.x,focus.z],x=Math.round(at[0])-span/2,z=Math.round(at[1])-span/2;
      if(!urgent&&!spare)spare=canvas.cloneNode(false);
      const target=urgent?canvas:spare;
      const ctx=target.getContext('2d');
      ctx.resetTransform();
      ctx.clearRect(0,0,target.width,target.height);
      pending={level,at,x,z,target,ctx,job:paint(ctx,x,z,span,target.width)};
    }
    // Yield only at the painter's safe boundaries. This is a soft budget:
    // one indivisible section may take longer on a dense block.
    // Spend less time on optional paint when the previous frame was slow.
    // Near the swap boundary restore the full budget even during a sprint.
    const slack=distance(level.at)<span*.246;
    const budget=level===levels[0]?1.1:1.65;
    const deadline=now()+((dt>.031&&slack&&!urgent)?budget*.46:budget);
    while(!pending.job.next().done)if(!urgent&&now()>=deadline)return;
    if(!urgent)spare=canvas;
    level.canvas=level.texture.image=pending.target;
    level.ctx=pending.ctx;
    level.rect.set(pending.x,pending.z,span,1);
    level.at=pending.at;
    level.texture.needsUpdate=true;
    pending=null;
  };
}
