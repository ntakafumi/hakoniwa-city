// A wet receiver lies at most 1.38 m below the local reflection plane.
// From a lower mirror eye all sample centres are on upward rays.
// For a standard perspective lens, world ray height is affine in NDC.
export function wetRows(view,level,height){
  if(!view.isPerspectiveCamera || !(level-view.position.y>1.39))return height;
  const p=view.projectionMatrix.elements,m=view.matrixWorld.elements;
  if(!(p[0]>0 && p[5]>0 && p[11]===-1 && p[15]===0 && !p[1] && !p[4]))return height;
  const slope=m[5]/p[5];
  if(!(slope<-.0001))return height;
  const peak=(m[1]*p[8]+Math.abs(m[1]))/p[0]+slope*p[9]-m[9];
  // Max UV excursion: (.052+.034)*.5*1.8 + 2.7*(.0018+.012+.017)
  // = .16056. Other pavement filter needs .033. Allow bilinear footprint
  // and round up to full fragment quads. Never shrink the viewport.
  const rows=2*Math.ceil(((.5-.5*peak/slope+.162)*height+3)/2);
  return Number.isFinite(rows)?Math.min(height,Math.max(4,rows)):height;
}
