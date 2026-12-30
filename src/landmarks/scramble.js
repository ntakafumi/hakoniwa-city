// Inferred apron, not a surveyed curb. Require all five Shibuya axes,
// with the same relative orientation as the current ground-level survey.
export function scramble(scene) {
  const ids=[355248078,355248080,355248081,1157451161,754454449];
  const ways=new Map();
  for(const w of scene.osm?.ways||[])if(ids.includes(w.id))ways.set(w.id,w);
  if(ways.size!==5)return;
  const axes=[];
  for(const id of ids){
    const w=ways.get(id);
    if(w.crosswalk!=='marked'||w.bridge||w.layer||w.tunnel||!w.points?.length)return;
    const a=w.points[0],b=w.points.at(-1);
    if(![a,b].every(([x,z])=>Math.max(Math.abs(x),Math.abs(z))<scene.size/2-2))return;
    axes.push([a,b]);
  }
  const [[a,b],[c,d],[e,f],[g,h],[i,j]]=axes;
  const ring=[a,j,c,d,f,e,i,h,g,b];
  const ref=[[0,0],[20,-2],[28,-8],[43,-5],[49,8],[46,24],[37,25],[30,32],[8,27],[-3,17]];
  if(!ring.every(([x,z],k)=>Math.hypot(x-a[0]-ref[k][0],z-a[1]-ref[k][1])<2))return;
  // Offset the outer four stripes toward the approaching streets. The
  // exposed stripe edge needs a shoulder before the narrower road resumes.
  const boundary=[];
  for(const [k,l] of [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,0]]){
    const p=ring[k],q=ring[l];
    boundary.push(p);
    if(![2,4,7,9].includes(k))continue;
    const x=q[0]-p[0],z=q[1]-p[1],len=Math.hypot(x,z);
    const offset=(t,d)=>[p[0]+t*x+d*z/len,p[1]+t*z-d*x/len];
    boundary.push(offset(0,3.65));
    if(k!==7)boundary.push(offset(.27,14),offset(.73,14));
    boundary.push(offset(1,3.65));
  }
  const approaches=[];
  // Local axes run clockwise around the apron. With left-hand traffic
  // the inbound lanes are the second half. Do not infer north/south flows.
  for(const [id,a,b] of [[1134562282,ring[9],ring[0]],[1134562280,ring[4],ring[5]]]){
    const way=scene.osm.ways.find(w=>w.id===id);
    if(way?.lanes!==4||way.oneway!==0||way.layer||way.bridge||way.tunnel)continue;
    if([way.lanesForward,way.lanesBackward].some(n=>n!=null&&n!==2))continue;
    approaches.push([a,b]);
  }
  return {ring:boundary,axes,approaches};
}
