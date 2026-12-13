// Sign panels have aluminium returns. Only the outward faces carry lettering.
export function signPanel(batch, key, x,y,z, dx,dz, hx,hy,hz, blade=false, category='') {
  const rim = blade ? .016 : .012;
  batch.box('c|#525455', x,y,z, dx,dz,hx,hy,hz,{bottom:true});
  const aspect = Math.round(hx/hy*10)/10;
  for (const s of blade ? [1,-1] : [1]) {
    const pt = (u,v) => [x+s*(dx*u*(hx-rim)-dz*(hz+.003)), y+v*(hy-rim), z+s*(dz*u*(hx-rim)+dx*(hz+.003))];
    batch.quad(key+'|'+aspect+'|'+category,pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),[0,1,1,0]);
  }
}

// Layout in physical proportions instead of stretching a fixed strip over the panel.
export function lettering(ctx, width, height, name, category, face, ink, vertical) {
  const family = face==='HK Brush'||face==='HK Retro'
    ? '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif'
    : '"Hiragino Sans","Yu Gothic","Noto Sans CJK JP",sans-serif';
  ctx.textBaseline='middle'; ctx.textAlign='center'; ctx.fillStyle=ink;
  function line(text, x,y, maxW, maxH, weight, font, tracking=0) {
    const letters = [...text];
    ctx.font=weight+' 100px '+font;
    const natural = letters.reduce((a,c)=>a+ctx.measureText(c).width,0)/100 + tracking*(letters.length-1);
    const size=Math.min(maxH,maxW/Math.max(.1,natural));
    ctx.font=weight+' '+size+'px '+font;
    let left=x-natural*size*.5;
    for (const ch of letters) {
      const w=ctx.measureText(ch).width;
      ctx.fillText(ch,left+w/2,y+size*.04);
      left+=w+size*tracking;
    }
  }
  const w=width,h=height;
  if (vertical) {
    const letters=[...name];
    const n=letters.length, pitch=Math.min(w*.77,h*.85/n);
    const fontSize=Math.min(w*.68,pitch*.92);
    ctx.font='700 '+fontSize+'px '+family;
    for(let i=0;i<n;i++){
      ctx.save();
      ctx.translate(w*.5,h*.5+(i-(n-1)/2)*pitch);
      if ('ー−～-'.includes(letters[i])) ctx.rotate(Math.PI/2);
      ctx.fillText(letters[i],0,fontSize*.04);
      ctx.restore();
    }
  } else if(category && w/h>3.7) {
    const split=Math.min(.37, (.42+[...category].length*.27)*h/w+.065);
    line(category,w*(.05+split*.5),h*.51,w*(split-.065),h*.28,500,family,.05);
    ctx.globalAlpha=.65;
    ctx.fillRect(w*(split+.05),h*.27,h*.012,h*.46);
    ctx.globalAlpha=1;
    line(name,w*(.5+split*.5),h*.50,w*(.82-split),h*.64,700,family,.085);
  } else {
    if(category) line(category,w*.5,h*.185,w*.8,h*.18,500,family,.13);
    line(name,w*.5,h*(category ? .61 : .5),w*.88,h*(category ? .49 : .65),700,family,.065);
  }
}

// Labels are data, never HTML or material-key syntax.
export function shopName(value) {
  if (typeof value !== 'string') return '';
  const text=value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim();
  return !text || /^[~]/u.test(text) || /[|<>]/u.test(text) || [...text].length>48 ? '' : text;
}

// Small sample case inside the glazing. Nothing projects into the walkable street.
export function sampleCase(fine, boxAt, P, base, t, side) {
  const frame='c|#494844', half=.50;
  const box=(key,u,v,h,w,d,r)=>boxAt(key,t+u,-v,base+h,w,d,r);
  box('caseLight|#cc9462|.24',0,.45,1.12,half,.56,.015);
  for(const u of [-half,half]) box(frame,u,.255,1.12,.019,.56,.21);
  for(let row=0;row<=3;row++){
    const h=.59+row*.345;
    box(frame,0,.25,h,half,.016,.205);
    box('entryLamp',0,.09,h-.022,half-.03,.007,.014);
    if(row===3) break;
    for(let n=-1;n<=1;n++){
      const u=n*.31, y=base+h+.025, k=row*3+n+1;

      const ceramic=k%3===1?'caseLight|#883c23|.38':'caseLight|#ece5d8|.33';
      const height=[.061,.088,.104][row];
      const round=(key,dx,depth,dy,thick,r,r2=r)=>{
        const [px,,pz]=P(t+u+dx,-.24+depth,0);
        fine.prism(key,px,y+dy,y+dy+thick,pz,r,r>.08?16:8,r2);
      };
      round(ceramic,0,0,0,.012,.057);
      round(ceramic,0,0,.012,height-.012,.062,.119);
      round('c|#fff0cf',0,0,height,.007,.12);
      round(['c|#794827','c|#bf7936','c|#c49c63'][row],0,0,height+.007,.004,.111);
      // Slices, egg half, scallions and seaweed above the broth.
      const top=height+.011;
      for(let j=0;j<=k%3;j++)round('c|#b5744c',-.061+j*.037,-.03,top+j*.004,.009,.038);
      round('c|#f4e8c8',.055,.029,top,.023,.033,.026);
      round('c|#e89b2b',.055,.029,top+.023,.004,.018);
      for(let j=0;j<5;j++)round('c|#618344',-.036+j*.012,.046+(j%2)*.016,top,.016,.009);
      if(k%2)box('c|#27372b',u+.054,.304,h+.025+top+.032,.035,.036,.004);
      box('c|#f8f0dc',u,.055,h+.043,.062,.025,.004);
    }
  }
}
