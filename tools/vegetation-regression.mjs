// Offline release gate: a local geometry edit must not change a plant outside
// the declared edit envelope. Records are raw surface.treeList or five-tuples
// [x,z,kind,height,crown], not rounded simulation exports.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
function normalized(t){
  const a=Array.isArray(t)?t:[t.x,t.z,t.kind,t.height,t.crown];
  if(a.length!==5||![a[0],a[1],a[3],a[4]].every(Number.isFinite)||typeof a[2]!=='string')throw Error('Invalid raw tree record');
  return a;
}
function count(records,outside){
  const map=new Map();
  for(const t of records){const a=normalized(t);if(!outside(a[0],a[1]))continue;
    const k=JSON.stringify(a);map.set(k,(map.get(k)||0)+1);
  }
  return map;
}
const dist=(x,z,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/d)):0;
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
};
export function protectVegetation(before,after,{paths=[],boxes=[],buffer=0}={}){
  if(!Number.isFinite(buffer)||buffer<0||!paths.every(p=>p.length>=2&&p.every(q=>q.length===2&&q.every(Number.isFinite)))||!boxes.every(b=>b.length===4&&b.every(Number.isFinite)&&b[0]<=b[2]&&b[1]<=b[3]))throw Error('Invalid edit envelope');
  const outside=(x,z)=>!boxes.some(([l,b,r,t])=>x>=l-buffer&&x<=r+buffer&&z>=b-buffer&&z<=t+buffer)&&
    !paths.some(p=>p.slice(1).some((b,i)=>dist(x,z,p[i],b)<=buffer));
  const A=count(before,outside),B=count(after,outside),removed=[],added=[];
  for(const [k,n] of A){const q=n-(B.get(k)||0);if(q>0)removed.push({record:JSON.parse(k),count:q});}
  for(const [k,n] of B){const q=n-(A.get(k)||0);if(q>0)added.push({record:JSON.parse(k),count:q});}
  const sum=m=>[...m.values()].reduce((a,b)=>a+b,0);
  return {pass:!removed.length&&!added.length,protectedBefore:sum(A),protectedAfter:sum(B),removed,added};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [before,after,envelope]=process.argv.slice(2);
  if(!before||!after)throw Error('Usage: node tools/vegetation-regression.mjs BEFORE.json AFTER.json [ENVELOPE.json]');
  const load=p=>JSON.parse(fs.readFileSync(p,'utf8'));
  const r=protectVegetation(load(before),load(after),envelope?load(envelope):{});
  console.log(JSON.stringify(r,null,2));if(!r.pass)process.exitCode=1;
}
