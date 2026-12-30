import * as THREE from 'three';
import { rng } from './geo.js';

// Eight original screen prints share a texture with the same pixel budget. No guessed prices, events,
// opening times or brand marks. The paper's reverse stays unprinted.
export function shopPrints(){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=1088;
  const c=canvas.getContext('2d'),random=rng(8731);
  const oval=(x,y,a,b,col,r=0)=>{
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill();
  };
  const shape=(col,path)=>{c.fillStyle=col;c.fill(new Path2D(path));};
  for(let k=0;k<8;k++){
    const ink=['#1b303a','#273f38','#463120','#223956','#31563d','#b35d2d','#71452e','#3a4c65'][k];
    const paper='#f2e5c8', red='#bc3824';
    c.save();c.translate((k%4)*192,(k>>2)*544);c.scale(.5,1);
    c.fillStyle=paper;c.fillRect(0,0,384,544);
    c.beginPath();c.rect(14,14,356,516);c.clip();
    c.fillStyle=ink;c.fillRect(14,14,356,516);
    if(k===0){
      // A bowl in three-quarter view, cut through the edge of the paper.
      oval(124,377,209,64,'#0c181c');
      shape(paper,'M-88 282 Q-46 436 140 438 Q325 433 357 280Z');
      oval(134,278,223,110,paper);oval(134,278,209,99,red);
      oval(134,278,201,93,'#944520');
      for(let i=0;i<30;i++){
        c.strokeStyle=i%2?'#ebb961':'#cf8f3c';c.lineWidth=4;
        c.beginPath();c.ellipse(108+random()*50,260+random()*48,90+random()*68,16+random()*40,random()*.3,0,6.29);c.stroke();
      }
      for(const x of [26,88,150]){
        oval(x,238,56,33,'#783621',-.23);oval(x,236,53,28,'#de9871',-.23);
        oval(x,235,42,21,'#b85f39',-.23);
      }
      oval(247,292,50,38,paper,-.3);oval(251,293,32,26,'#ee8a1a',-.3);
      for(let i=0;i<43;i++)oval(28+random()*130,298+random()*41,9,4,i%2?'#486739':'#9aab51',random()*3);
      for(const x of [85,122,163]){
        c.save();c.translate(x,0);shape('#e0c69a','M0 179 C38 129 -44 111 7 39 C-10 114 65 110 0 179');c.restore();
      }
      shape('#dba365','M211 225 L378 70 L379 85Z M218 228 L379 103 L379 118Z');
    }else if(k===2){
      oval(189,277,148,148,'#b96730');
      oval(178,368,131,27,paper);oval(287,291,48,43,paper);oval(287,291,34,29,ink);
      shape(paper,'M64 235 Q71 373 175 371 Q271 369 279 235Z');
      oval(171,236,108,33,paper);oval(171,236,96,25,'#462315');
      for(const x of [135,170,205]){
        c.save();c.translate(x,12);shape(paper,'M0 179 C38 129 -44 111 7 39 C-10 114 65 110 0 179');c.restore();
      }
    }else if(k>=4){
      c.fillStyle=paper;c.fillRect(0,0,384,544);
      if(k===4){
        oval(192,310,145,145,'#d7dfb3');
        for(let i=0;i<9;i++){
          const a=i*.72, x=190+92*Math.cos(a),y=305+101*Math.sin(a);
          oval(x,y,30,64,i%2?'#466d47':'#68884c',a+.5);oval(x+5,y-7,8,36,'#94a76b',a+.5);
        }
        shape(ink,'M185 455 Q177 300 221 170 L232 174 Q193 315 199 455Z');
      }else if(k===5){
        c.fillStyle='#e8c382';c.fillRect(28,185,329,280);
        for(const [x,y,r] of [[105,290,70],[216,350,91],[281,245,55]]){
          oval(x,y,r,r,'#c86c25');oval(x-14,y-17,r*.66,r*.66,'#ed9b39');
          oval(x+12,y-r*.85,27,10,'#516538',-.48);
        }
      }else if(k===6){
        c.fillStyle='#b9733d';c.fillRect(25,195,334,262);
        oval(195,336,139,76,'#814827');oval(190,317,139,75,'#e0a15d',-.10);
        for(let j=0;j<4;j++)oval(115+j*45,300+j*7,11,37,'#f2cf89',.68);
        for(let j=0;j<8;j++)oval(75+j*34,426,10,22,'#e6bc76',-.5);
      }else{
        c.fillStyle=ink;c.fillRect(28,184,328,303);
        for(const [x,y,r] of [[113,272,62],[256,332,76],[129,412,50]]){
          for(let j=0;j<6;j++){
            const a=j*Math.PI/3;oval(x+Math.cos(a)*r*.49,y+Math.sin(a)*r*.49,r*.28,r*.53,j%2?'#d6a7a1':'#e0c4a9',a+Math.PI/2);
          }
          oval(x,y,r*.19,r*.19,'#b57b54');
        }
      }
    }else{
      c.fillStyle=paper;c.fillRect(0,0,384,544);
      oval(k===1?115:261,149,82,82,red);
      if(k===1){
      shape(ink,'M-10 350 L98 231 L126 247 L224 128 L312 236 L394 277 L394 590 L-10 590Z');
      shape(paper,'M151 225 L224 128 L293 214 L237 183 L254 223 L211 190 L174 241 L188 202Z');
      }else{
        shape(ink,'M-5 161 Q132 98 210 288 Q282 400 390 182 L389 549 L-5 545Z');
        for(let j=0;j<12;j++){
          c.strokeStyle=paper;c.lineWidth=3;
          c.beginPath();c.moveTo(0,169+j*10);
          c.bezierCurveTo(144,89+j*13,200,561+j*4,387,205+j*13);c.stroke();
        }
      }
      for(let j=0;j<22;j++){
        c.beginPath();c.lineWidth=2;c.strokeStyle='#ecdbaf';
        for(let x=-10;x<400;x+=3)c.lineTo(x,(k===1?338:421)+j*9+12*Math.sin(.023*x+.12*j)+4*Math.sin(.076*x));
        c.stroke();
      }
    }
    const label=['麺','山','珈琲','波','茶','果','麦','花'][k];
    c.font='bold 48px "Hiragino Mincho ProN","Yu Mincho",serif';
    c.textAlign='center';c.fillStyle=k%2?red:paper;c.fillText(label,k%2?49:192,k%2?79:506);
    for(let i=0;i<7750;i++){
      c.fillStyle=i%2?'#ffefb922':'#20190c25';
      c.fillRect(random()*384,random()*544,random()*2,random()*2);
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.81,side:THREE.DoubleSide});
}

export function printSheet(batch,pt,t,y,w,h,k,seed,trade,slot=0,salt=0){
  if(Number.isInteger(seed)){
    // Use food/store motifs only for compatible generic trade categories.
    // No actual business names or claims are generated by these prints.
    const primary=({0:5,1:7,3:2,6:6,10:0,11:4})[trade];
    const decor=[1,3,7].filter(i=>i!==primary);
    let mixSeed=(seed^Math.imul((salt|0)+1,0x9e3779b1))>>>0;
    mixSeed=(mixSeed^(mixSeed>>>16))>>>0;
    k=primary!=null&&slot===0?primary:decor[(mixSeed+Math.max(0,slot-(primary!=null?1:0)))%decor.length];
  }
  const u=(k%4)*.25,v=1-(k>>2)*.5;
  batch.quad('shopPrint',pt(t-w,y-h),pt(t+w,y-h),pt(t+w,y+h),pt(t-w,y+h),
    [u+.002,v-.497,u+.248,v-.003]);
}
