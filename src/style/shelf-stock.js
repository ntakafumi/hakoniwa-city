// Fit all pieces in the original shelf slot. Depth increases into the shop.
export function stockItem(box,round,cell,paint,x,z,y,w,h,d,seed){
  const H=h*2;
  if(cell===8 && seed%3===1){
    const r=Math.min(w*.92,H*.34);
    round(paint,x,z,y,y+H*.68,r,8);
    round(paint,x,z,y+H*.68,y+H*.82,r,8,r*.5);
    round('c|#eae5d6',x,z,y+H*.82,y+H,r*.54,8);
    return;
  }
  if(cell===6){
    // A small loaf with a rounded, narrower crown.
    const r=Math.min(w,d*.88);
    round(paint,x,z,y,y+H*.59,r*.76,9,r);
    round(paint,x,z,y+H*.59,y+H,r,9,r*.59);
    return;
  }
  if(cell===2 && seed%5===1){
    // A stack of books on its side, with the cut page edges set inward.
    const count=3+seed%2,step=H/count;
    for(let i=0;i<count;i++){
      const dx=(i%2?1:-1)*w*.04;
      box(i%2?paint:'c|#553c30',x+dx,z,y+step*(i+.10),w*.96,step*.10,d);
      box('c|#d5c9ad',x+dx,z+.007,y+step*(i+.6),w*.91,step*.40,d-.01);
    }
    return;
  }
  // Round tins and two fitted boxes occupy the same reserved slot as a carton.
  if((cell===5||cell===18) && seed%7===1 && w>.036){
    const r=Math.min(w*.93,d*.94);
    round(paint,x,z,y,y+H*.87,r*.96,10);
    round('c|#e3ce9c',x,z,y+H*.87,y+H,r,10);
    return;
  }
  if((cell===5||cell===18) && seed%7===4 && H>.17){
    for(let i=0;i<2;i++){
      const base=y+i*h,scale=i?.91:1;
      box(i?'c|#b37042':paint,x,z,base+h*.42,w*.96*scale,h*.42,d*.96*scale);
      box('c|#e3dac4',x,z,base+h*.92,w*scale,h*.08,d*scale);
    }
    return;
  }
  // Folded carton with a fitted lid. Both parts stay in the shelf slot.
  if((cell===5||cell===18) && seed%3!==0){
    const lid=cell===5?.23:.14;
    box(paint,x,z,y+h*(1-lid),w*.952,h*(1-lid),d*.946);
    box(seed%2?'c|#e9dbbb':'c|#534843',x,z,y+H-h*lid,w,h*lid,d);
    return;
  }
  box(paint,x,z,y+h,w,h,d);
  if(cell===0||cell===5||cell===8||cell===18||cell===2){
    const book=cell===2;
    box(book?'c|#c6ad78':'c|#dedbc9',x,z-d-.001,y+H*(book?.77:.48),
      w*(book?.89:.68),H*(book?.038:.113),.001);
  }
}
