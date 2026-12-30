// Entirely generated from oscillators and seeded noise. No external samples.
// The buffers are built only for sounds actually requested by the listener.
const RATE=22050,TAU=2*Math.PI;
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
}
function voice(ctx,duration,seed,sample,loop=false){
  const n=Math.ceil(duration*RATE),buffer=ctx.createBuffer(1,n,RATE),a=buffer.getChannelData(0);
  let low=0,mid=0,prev=0,randomNoise=random(seed);
  const seam=loop?Math.min(.23,duration*.23):.008;
  const extra=Math.floor(seam*RATE);
  for(let k=0;k<n+(loop?extra:0);k++){
    const t=k/RATE,u=randomNoise();
    low+=.036*(u-low);
    mid+=.31*(u-mid);
    const v=sample(t,k/n,low,mid,u-prev);
    prev=u;
    if(loop&&k>=n){
      const q=(k-n)/extra;
      a[k-n]=a[k-n]*Math.sqrt(q)+v*Math.sqrt(1-q);
    }else a[k]=loop?v:v*Math.min(1,t*1300,(n-k)/extra);
  }
  return buffer;
}
const pulse=(x,slope)=>x>=0?Math.exp(-x*slope):0;
const beat=(t,f)=>Math.sin(TAU*t*f);
export function environmentBuffer(ctx,name){
  switch(name){
    case 'wind':return voice(ctx,5.2,7,(t,q,l,m)=>l*(.18+.047*beat(q,2)+.038*beat(q,3))+.017*m,true);
    case 'rain':return voice(ctx,3.9,17,(t,q,l,m,h)=>.10*m+.09*l+.012*h+
      .025*beat(t,1730)*pulse((t*11+beat(q,9)*.1)%1,21)*pulse((q*9)%1,2.1),true);
    case 'sea':return voice(ctx,8.5,3,(t,q,l,m,h)=>{
      const swell=.46+.32*beat(q,2)+.16*beat(q+.14,3);
      return (.53*l+.1*m+.006*h)*swell+.045*l;
    },true);
    case 'train':return voice(ctx,3.5,22,(t,q,l,m)=>{
      const joint=q*9%1,a=pulse(joint,18)+pulse(joint-.27,16);
      return .66*l+.033*beat(q,278)+.011*beat(q,815)+a*(.27*m+.083*beat(q,531));
    },true);
    case 'bell':return voice(ctx,.62,8,t=>.11*(beat(t,787)+.5*beat(t,1232)+.23*beat(t,1947))*pulse(t,9));
    case 'jets':return voice(ctx,3.2,28,(t,q,l,m,h)=>.095*m+.015*h+.062*l,true);
    default:throw new Error('Unknown ambience');
  }
}
const surfaces={
  stone:[128,.86,.08,.011,30],pavement:[109,.8,.1,.014,27],grass:[90,.54,.135,.041,18],
  forest:[84,.47,.19,.051,20],gravel:[101,.58,.21,.069,25],sand:[78,.48,.15,.035,17],
  wet:[124,.7,.21,.075,23],snow:[83,.41,.23,.039,17]
};
export function effectBuffer(ctx,event,material,variant){
  if(event==='jump')return voice(ctx,.225,82+variant,(t,q,l,m)=>
    (.086*beat(t,210+t*410)+.06*beat(t,316+t*484))*Math.sin(q*Math.PI)*pulse(t,4.5)+m*.145*pulse(t,24));
  const land=event==='land',seed=variant+(land?38:3);
  const [pitch,hard,body,edge,decay]=surfaces[material]||surfaces.pavement;
  return voice(ctx,land?.39:.285,seed,(t,q,l,m,h)=>{
    const impact=Math.sin(TAU*pitch*(1+.017*variant)*t*(1-.35*q))*pulse(t,land?25:47);
    const bumps=pulse(t,decay)+.55*pulse(t-.041-variant*.002,decay*1.34);
    const scuff=(.2*l+body*m+edge*h)*bumps;
    const tap=material==='wet'?.055*beat(t,615+t*1220)*pulse(t-.053,40):0;
    const crumble=(material==='snow'||material==='gravel')?.09*h*pulse(t-.019,21)*beat(t,45):0;
    return (hard*impact*.29+scuff+tap+crumble)*(land?1.36:.92);
  });
}
