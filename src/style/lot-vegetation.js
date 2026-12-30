// Terrain tests on unclassified lots are independent of the walker. A 5 m
// step leaves most of a 52 m patch in place. Reuse those tests in a bounded
// window owned by this world, including when the player doubles back.
import {C,isRoad} from '../surface.js';

const HARD=1, BRIDGE=2, BANK=4, PAVED=8, NEIGHBOUR=16, ROAD=32, EDGE=64, VERGE=128;

export function lotVegetation(surface,banks,cell,radius,nearGreen){
  // Two coordinate tags distinguish opposite edges, jumps and negative cells.
  // At the default radius these buffers cost less than 0.75 MiB per map.
  const stride=Math.min(192,Math.ceil(2*radius/cell)+2),n=stride*stride;
  const col=new Int32Array(n),row=new Int32Array(n),rules=new Uint8Array(n);
  const slope=new Float64Array(n),growth=new Float64Array(n);
  col.fill(-2147483648);
  const at=(x,z)=>surface.classAt(x,z);
  const byBuilding=(x,z,d)=>at(x+d,z)===C.BUILDING||at(x-d,z)===C.BUILDING||
    at(x,z+d)===C.BUILDING||at(x,z-d)===C.BUILDING;
  const corner=(x,z,d)=>at(x+d,z+d)===C.BUILDING||at(x+d,z-d)===C.BUILDING||
    at(x-d,z+d)===C.BUILDING||at(x-d,z-d)===C.BUILDING;

  function survey(k,x,z){
    if(surface.parkGarden?.inside(x,z)||surface.stationSquare?.maintained(x,z)||
      surface.forecourtAt?.(x,z)||surface.cycleAt?.(x,z)||surface.hardAt?.(x,z))return HARD;
    if(surface.underViaduct?.(x,z))return BRIDGE;
    // A strip of grass may creep across the edge of a paved lot.
    let mask=nearGreen(x,z,.3)?EDGE:nearGreen(x,z,.9)?VERGE:0;
    if(banks.size&&banks.has(Math.round(x)+','+Math.round(z)))return mask|BANK;
    if(byBuilding(x,z,2.4)||byBuilding(x,z,5)||corner(x,z,3.5))return mask|PAVED;
    if(byBuilding(x,z,4.6)||corner(x,z,3.3)||byBuilding(x,z,2.3))mask|=NEIGHBOUR;
    if(isRoad(at(x+3,z))||isRoad(at(x-3,z))||isRoad(at(x,z+3))||isRoad(at(x,z-3)))mask|=ROAD;
    const grade=Math.hypot(surface.heightAt(x+3,z)-surface.heightAt(x-3,z),
      surface.heightAt(x,z+3)-surface.heightAt(x,z-3))/6;
    slope[k]=grade>.16?Math.min(.9,.3+(grade-.16)*4):0;
    growth[k]=surface.bank?.cover(x,z)??0;
    return mask;
  }

  // Scratch result is consumed immediately. The edge distance, weed field,
  // blades, stones and their relative order still follow the current camera.
  const out={chance:0,fringe:0,weedy:0};
  return (i,j,x,z,d,field)=>{
    const k=((j*stride+i)%n+n)%n;
    if(col[k]!==i||row[k]!==j){
      rules[k]=survey(k,x,z);
      col[k]=i;row[k]=j;
    }
    const mask=rules[k];
    if(mask&HARD)return null;
    out.fringe=out.weedy=0;
    if(d<radius*.75&&(mask&(EDGE|VERGE))){
      out.fringe=(mask&EDGE) ? .62 : .4;
      out.chance=(mask&EDGE) ? .6 : .22;
    }else if(mask&BANK)out.chance=.85;
    else if(mask&(PAVED|BRIDGE))out.chance=0;
    else {
      let weeds=Math.max(field(x,z),slope[k]);
      if(weeds>.22&&(mask&NEIGHBOUR))weeds=0;
      out.weedy=Math.max(weeds,growth[k]);
      out.chance=Math.max(weeds>.22 ? .2+weeds*.6 : .006,.75*growth[k]);
      if(out.chance>.1&&(mask&ROAD))out.chance=.012;
    }
    return out;
  };
}
