// The palette choice is a rendering hint. Never write an inferred year to the scene.
const materials={
  brick:['#965e4a','#79554a'],stone:['#b4a998','#a7a398'],concrete:['#aaa89e','#999c99'],
  glass:['#85969e','#667b84'],metal:['#99a2a4','#697379'],steel:['#898f92','#777d80'],
  wood:['#8e7358','#6a5343'],tiles:['#b6a492','#92725e'],plaster:['#d2ccbf','#c7c5b9']
};
export function envelope(tags){
  const material=String(tags['building:material']||'').trim().toLowerCase();
  const date=String(tags.start_date||tags['building:year']||'');
  const out={};
  if(Object.hasOwn(materials,material))out.fabric=material;
  if(/^\d{4}(-\d{2}(-\d{2})?)?$/.test(date)){
    const year=Number(date.slice(0,4));
    if(year>=1000&&year<=new Date().getFullYear())out.builtYear=year;
  }
  return out;
}
export const facadeReflectance=new WeakMap();
export function streetFinish(b,facade,base,explicit){
  const {fabric,builtYear,seed}=b;
  const type=(seed>>>13)%10;
  const era=builtYear?(builtYear<1985?0:builtYear<2005?1:2):type<3?0:type<7?1:2;
  const urban=['office','apartment','shop','tower'].includes(facade);
  let wall=base,finish;
  if(!explicit){
    if(Object.hasOwn(materials,fabric))wall=materials[fabric][seed&1];
    else if(urban && (seed>>>18)%3!==0){
      const choices=[['#ad9e8b','#a89279','#bcb5a3','#877166'],['#c3bcb1','#a98a76','#8c8179','#b6afa0'],
        ['#cdd1d0','#8f999e','#e0ded7','#596369']];
      wall=choices[era][(seed>>>9)%4];
    }
  }
  const glass=fabric==='glass',solid=['brick','tiles','stone','concrete'].includes(fabric);
  if(facade==='office'){
    if(glass)finish='curtain';
    else if(solid||era===0)finish=['punched','piers','deep'][(seed>>>0)%3];
    else if(era===2)finish=['ribbon','curtain','piers'][(seed>>>0)%3];
  }else if(facade==='tower'){
    if(glass)finish='glass';
    else if(solid)finish=fabric==='stone'?'stone':'masonry';
  }else if(facade==='house'&&fabric){
    finish=({metal:'panel',steel:'panel',wood:'siding',tiles:'tile',plaster:'plaster'})[fabric];
  }
  const rgb=parseInt(wall.slice(1),16);
  const light=(.21*(rgb>>16)+.72*((rgb>>8)&255)+.07*(rgb&255))/255;
  facadeReflectance.set(b,glass ? .33:Math.max(.15,light*light));
  return {wall,finish,fade:urban?[.92,.985,1.05][era]:1};
}
