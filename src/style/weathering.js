import {C} from '../surface.js';

// A visual estimate only. Do not add provenance or inferred dates to GIS.
export function splashHeight(b,surface,e){
  const x=(e.a[0]+e.b[0])*.5+e.nx*.72,z=(e.a[1]+e.b[1])*.5+e.nz*.72;
  const kind=surface.classAt(x,z);
  const soft=kind===C.LOT||kind===C.GRASS||kind===C.WOOD;
  const exposure=surface.underViaduct?.(x,z) ? .55 : soft ? 1.15 : .85;
  const absorption=({brick:1.1,plaster:1.08,glass:.53,steel:.62,metal:.62})[b.fabric]??1;
  const age=b.builtYear?(b.builtYear<1985?1.22:b.builtYear<2005?1:.72):.9+((b.seed>>>5)%5)*.064;
  return Math.min(1.48,exposure*absorption*age);
}
