// Original, static artwork. This is not a map observation or a real ad.
import * as THREE from 'three';

export function cityScreen(city){
  const east=city==='east-hall',canvas=document.createElement('canvas');
  canvas.width=east?1536:768;
  canvas.height=east?256:768;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#102b54');sky.addColorStop(.48,'#836b9a');
  sky.addColorStop(.77,'#ff9c72');sky.addColorStop(1,'#fee2a1');
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  let seed=117;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  ctx.fillStyle='#fff2c7';
  ctx.beginPath();ctx.arc(w*(east?.824:.7),h*.63,h*.13,0,Math.PI*2);ctx.fill();
  for(let layer=0;layer<3;layer++){
    for(let x=0;x<w;){
      const bw=(.018+.05*rand())*h,y=(.56+.115*layer+.19*rand())*h;
      ctx.fillStyle=['#755674','#423b5e','#182b46'][layer];
      ctx.fillRect(x,y,bw,h-y);ctx.fillRect(x+.2*bw,y-h*.015,.36*bw,h*.018);
      if(rand()>.7)ctx.fillRect(x+.3*bw,y-h*.09,1,h*.1);
      ctx.fillStyle=layer===2?'#ffce83':'#d9b097';
      for(let i=x+3;i<x+bw-2;i+=5)for(let j=y+4;j<h;j+=6)if(rand()>.66)ctx.fillRect(i,j,2,2);
      x+=bw+rand()*3;
    }
  }
  ctx.textAlign='center';ctx.fillStyle='#fffaf3';
  function label(text,x,y,size){
    ctx.font='700 '+size+'px sans-serif';ctx.fillText(text,x,y);
  }
  if(east){
    label('夜 を 歩 く',768,112,48);
    label('N I G H T   W A L K',768,145,14);
    // Two original transit posters flank the panorama. Keep type clear
    // of the panel joints. All three share a single static texture.
    for(const x of [0,1024]){
      ctx.save();ctx.translate(x,0);
      const coast=x===0;
      ctx.fillStyle=coast?'#b4dad5':'#eee0c2';ctx.fillRect(0,0,512,256);
      ctx.fillStyle=coast?'#fff2c8':'#d85137';ctx.beginPath();
      ctx.arc(350,104,68,0,Math.PI*2);ctx.fill();
      for(let k=0;k<4;k++){
        ctx.fillStyle=(coast?['#71abae','#45909a','#24617d','#143951']:['#c7ab89','#ae725c','#824d43','#392f3b'])[k];
        ctx.beginPath();ctx.moveTo(0,256);
        for(let i=0;i<=512;i+=4){
          const h=coast?Math.sin(i*.018+k)*14+Math.cos(.03*i-k)*5:Math.min(60,Math.abs(i-358+k*36)*.56);
          ctx.lineTo(i,(coast?158:96)+k*26+h);
        }
        ctx.lineTo(512,256);ctx.fill();
      }
      ctx.fillStyle=coast?'#163b52':'#582e30';
      label(coast?'海 へ':'山 へ',111,97,49);
      label(coast?'C O A S T':'H I G H L A N D S',111,124,13);
      ctx.restore();
    }
  }else{
    // Record sleeve artwork, rasterized once at construction.
    ctx.save();
    ctx.translate(516,249);
    const disc=ctx.createLinearGradient(-160,-170,160,170);
    ['#111323','#44435d','#100f22','#272034','#110e20'].forEach((c,i)=>disc.addColorStop(i/4,c));
    for(const [r,ink] of [[194,disc],[66,'#eb583a'],[12,'#ffd092']]){
      ctx.fillStyle=ink;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle='rgba(252,218,188,.21)';ctx.lineWidth=2;
    for(let r=77;r<190;r+=7){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
    ctx.textAlign='left';ctx.fillStyle='#fff4cb';
    label('LIVE',40,193,116);label('MUSIC',40,294,95);
    label('夜 の 音 楽 会',46,367,36);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map,roughness:.32,emissiveMap:map,
    emissive:0xffffff,emissiveIntensity:.62,side:THREE.DoubleSide});
}
