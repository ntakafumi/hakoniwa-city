// The old "known" flag tells the renderer whether to fit a height.
// It does not establish who supplied it, how it was measured or its accuracy.
function record(scene,value,unit,source,method,status,extra={}){
  const meta=source==='osm'?scene.osm:source==='tile'?scene.mapInfo:scene.dataSources?.[source];
  return {value:value??null,unit,source,method,status:value==null?'missing':status,
    fetched:meta?.fetched??null,accuracy:null,...extra};
}

export function buildingEvidence(scene,b,site) {
  const reported=new Set(b.mappedFields||[]);
  const input=scene.mapInfo?.schema==='OpenMapTiles'?'tile':'input';
  const src=b.heightSource;
  const levelSrc=b.levelsSource||(reported.has('levels')?'osm':null);
  const observed=src==='osm'||src==='plateau';
  const attr=(value,unit,source,method,status,extra)=>record(scene,value,unit,source,method,status,extra);
  let height;
  if(src==='plateau')height=attr(b.height,'m',src,'measuredHeight','recorded',
    {dataset:b.evidence?.dataset??null,overlap:b.evidence?.overlap??null});
  else if(src==='osm')height=attr(b.height,'m',src,'height-tag','recorded');
  else if(src==='points')height=attr(b.height,'m',src,'roof-p80-minus-ground-median','estimated',{samples:b.evidence?.points??null});
  else if(src==='tile')height=attr(b.height,'m',src,'render_height','provided');
  else if(b.known||src)height=attr(b.height,'m',src||'input','unspecified','provided');
  else if(b.known===false)height=attr(b.height,'m','rule',b.heightMethod||(levelSrc?'storeys':'preset'),'estimated',b.heightEstimate?{reference:b.heightEstimate}:{});
  else height=attr(b.height,'m','unknown','unspecified','unknown');
  const fields={
    height,
    levels:levelSrc ? attr(b.levels,'floor',levelSrc,'storeys','recorded'):
      attr(b.levels,'floor','rule',observed||b.known?'from-height':'preset','estimated'),
    kind:reported.has('kind')?attr(b.kind,null,'osm','building-tag','derived'):
      attr(b.kind,null,'rule',b.inferredUse||'context','estimated'),
    footprint:b.roofPlanes?attr('polygon',null,'plateau','roof-outline','derived'):
      attr('polygon',null,input,'outline','provided')
  };
  if(b.precinctOffice){
    fields.kind=attr(b.kind,null,'osm','office-name','derived',{way:b.osmWay});
    if(b.precinctOffice.faith)fields.religion=attr(b.precinctOffice.faith,null,'osm','religion-tag','recorded',{way:b.osmWay});
  }
  if(reported.has('kind')&&b.hallUse){
    const basis=b.hallUse.basis;
    const inferred=basis==='building-and-name';
    fields.kind=attr(b.kind,null,'osm','hall-'+basis,inferred?'estimated':'derived',{way:b.osmWay});
    if(b.hallUse.faith)fields.religion=attr(b.hallUse.faith,null,'osm','religion-tag','recorded',{way:b.osmWay});
    if(b.hallUse.form==='pagoda')fields.form=attr('pagoda',null,'osm','building-tag','recorded',{way:b.osmWay});
  }
  if(b.roofSample)fields.roof=attr(b.roofSample,null,'aerial','roof-colour-sample','estimated');
  for(const k of ['wall','roof','roofShape','builtYear','fabric','roofOnly']){
    const v=b.style?.[k]??b[k];
    if(v!=null)fields[k]=reported.has(k)?attr(v,null,'osm','building-tag','derived'):attr(v,null,'input','unspecified','provided');
  }
  if(b.shopName)fields.shopName=attr(b.shopName,null,b.shopOsmId?'osm':b.tradeSource||'input','nearest-poi','estimated',
    {poiId:b.shopOsmId??null,distance:b.tradeDistance??null});
  if(site){
    const link=site.dimensions?.height;
    const survey=site.survey,derived=survey?.roofSpan!=null&&site.modelHeight===survey.roofSpan;
    if(site.usage && site.usage!==fields.kind.value){
      fields.inputKind=fields.kind;
      if(fields.religion){
        fields.inputReligion=fields.religion;
        delete fields.religion;
      }
      fields.kind=attr(site.usage,null,'landmark','site-association','derived',{id:site.id});
    }
    if(survey){
      const evidence={id:survey.id,dataset:'PLATEAU '+survey.city+' '+survey.year+' / '+survey.mesh,
        reference:survey.reference, fetched:null};
      fields.surveyHeight=attr(survey.measuredHeight,'m','plateau','measuredHeight','recorded',evidence);
      if(Number.isFinite(survey.roofSpan))fields.roofSpan=attr(survey.roofSpan,'m','plateau','lod2-span','derived',evidence);
      const p=survey.profile;
      if(p?.datum==='front-court'&&Number.isFinite(p.base)&&p.units==='m'){
        const rule={dataset:p.dataset,reference:p.reference,fetched:null,datum:p.datum,baseElevation:p.base,crs:p.crs};
        if(Number.isFinite(p.ridge))fields.ridgeAboveCourt=attr(p.ridge,'m','points','roof-section','estimated',rule);
        if(Number.isFinite(p.portico))fields.porchAboveCourt=attr(p.portico,'m','points','roof-section','estimated',rule);
      }
    }
    if(site.surveys?.length){
      fields.surveyPartHeights=attr(site.surveys.map(r=>r.measuredHeight),'m','plateau','lod1-parts','recorded',
        {ids:site.surveys.map(r=>r.id),reference:site.surveys[0].reference,association:'estimated'});
    }
    if(Number.isFinite(site.modelHeight))fields.modelHeight=attr(site.modelHeight,'m','landmark',link?'documented':derived?'lod2-span':site.surveys?.length?'lod1-envelope-max':'model','modelled',
      {reference:link||(derived?survey.reference:site.surveys?.[0]?.reference??null)});
    fields.landmark=attr(site.name||site.id,null,'landmark','site-association','derived',{id:site.id});
  }
  return fields;
}

// A source key is reusable when unambiguous. Shape keys are only candidates
// for linking. They change if the outline is clipped, split or redrawn.
export function compactKey(text){
  let a=2166136261,b=17;
  for(let i=0;i<text.length;i++){
    const c=text.charCodeAt(i);
    a=Math.imul(a^c,16777619);
    b=(Math.imul(b,65599)+c)|0;
  }
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);
}

function shapeCode(rings,frame){
  const code=([x,z])=>{
    const ll=frame?.toLatLon(x,z);
    return ll ? Math.round(ll[0]*1e6)+','+Math.round(ll[1]*1e6) :
      Math.round(x*100)+','+Math.round(z*100);
  };
  const ringCode=ring=>{
    const pts=ring.map(code);
    if(pts.length>1&&pts.at(-1)===pts[0])pts.pop();
    // Normalise winding and the first vertex. Polygon holes are unordered.
    let start=0;
    for(let i=1;i<pts.length;i++)if(pts[i]<pts[start])start=i;
    const sorted=[...pts.slice(start),...pts.slice(0,start)];
    const forward=sorted.join('|'),backward=[sorted[0],...sorted.slice(1).reverse()].join('|');
    return forward<backward?forward:backward;
  };
  return compactKey([ringCode(rings[0]),...rings.slice(1).map(ringCode).sort()].join('/'));
}

export function buildingKeys(scene,frame){
  const seen=new Map(),used=new Map();
  const keys=scene.buildings.map((b,index)=>{
    const shape=shapeCode(b.rings,frame);
    const osm=b.osmWay==null?null:'osm:way/'+b.osmWay;
    const plateau=b.plateauId==null?null:'plateau:'+b.plateauId;
    const stem=osm||plateau||'shape:'+shape;
    seen.set(stem,(seen.get(stem)||0)+1);
    return {index,stem,shape,osm,plateau};
  });
  return keys.map(({index,stem,shape,osm,plateau})=>{
    const multi=seen.get(stem)>1;
    const base=multi?stem+'@'+shape:stem;
    const n=used.get(base)||0;
    used.set(base,n+1);
    return {key:base+(n?'#'+n:''),index,osm,plateau,shape,
      identity:multi?'ambiguous':osm||plateau?'source':'geometry'};
  });
}

export function siteByBuilding(surface){
  const result=new Map();
  for(const m of surface?.landmarkSites||[]){
    for(const i of m.buildingIndices||[])result.set(i,m);
  }
  return result;
}
