// Both detail levels use the same pixel dimensions. Share one spare canvas
// and keep the active image and its world-space rectangle together.
export function groundUpdates(levels,paint,now=()=>performance.now()){
  let spare=null,pending=null;
  return (focus,dt=0)=>{
    if(!focus)return;
    const distance=at=>at?Math.max(Math.abs(focus.x-at[0]),Math.abs(focus.z-at[1])):Infinity;
    // A sprint can cross the .29 boundary before a job started at .20
    // finishes. Keep it while the new centre is still inside the .20 band,
    // with room for a few steps after the swap. Drop it after a turn back.
    if(pending){
      const drift=distance(pending.at);
      if(drift>pending.level.span*.14||drift>=distance(pending.level.at))pending=null;
    }

    // An urgent level can finish its own pending paint now. A different
    // urgent level paints in place, leaving the spare free for resumption.
    const urgent=levels.find(l=>distance(l.at)>=l.span*.29);
    const level=urgent||pending?.level||levels.find(l=>distance(l.at)>=l.span*.2);
    if(!level)return;
    const {span,canvas}=level;
    let work=pending?.level===level?pending:null;
    if(!work){
      const at=[focus.x,focus.z],x=Math.round(at[0])-span/2,z=Math.round(at[1])-span/2;
      if(!urgent&&!spare)spare=canvas.cloneNode(false);
      const target=urgent?canvas:spare;
      const ctx=target.getContext('2d');
      ctx.resetTransform();
      ctx.clearRect(0,0,target.width,target.height);
      work={level,at,x,z,target,ctx,job:paint(ctx,x,z,span,target.width)};
      if(!urgent)pending=work;
    }
    // Yield only at the painter's safe boundaries. This is a soft budget:
    // one indivisible section may take longer on a dense block.
    // Spend less time on optional paint when the previous frame was slow.
    // Near the swap boundary restore the full budget even during a sprint.
    const slack=distance(level.at)<span*.246;
    const budget=level===levels[0]?1.1:1.65;
    const deadline=now()+((dt>.031&&slack&&!urgent)?budget*.46:budget);
    while(!work.job.next().done)if(!urgent&&now()>=deadline)return;
    if(work===pending){
      spare=canvas;
      pending=null;
    }
    level.canvas=level.texture.image=work.target;
    level.ctx=work.ctx;
    level.rect.set(work.x,work.z,span,1);
    level.at=work.at;
    level.texture.needsUpdate=true;
  };
}

// Looking at a distant landmark with an orbit camera used to send both
// detail textures and the grass buffer a hundred metres down the street.
// Keep the ordinary following camera centred at the walker. During a low
// orbit use the foreground, smoothly returning to the focus for aerial views.
export function groundFocus(surface,eye,focus,scratch){
  if(!eye||!focus)return focus;
  const dx=eye.x-focus.x,dz=eye.z-focus.z,d2=dx*dx+dz*dz;
  if(d2<=121||Math.max(Math.abs(eye.x),Math.abs(eye.z))>surface.half)return focus;
  const clearance=eye.y-surface.heightAt(eye.x,eye.z);
  if(!Number.isFinite(clearance)||clearance>=48)return focus;
  const t=Math.max(0,(clearance-10)/38),k=1-t*t*(3-2*t);
  const scale=k*(1-11/Math.sqrt(d2));
  scratch.x=focus.x+dx*scale;
  scratch.z=focus.z+dz*scale;
  scratch.y=focus.y+(eye.y-focus.y)*scale;
  return scratch;
}
