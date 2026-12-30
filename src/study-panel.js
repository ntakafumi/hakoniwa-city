import * as THREE from 'three';
import {getLanguage} from './i18n.js';
import {createStudy,exampleLayer} from './study.js';
import {studyDisplay,SWATCHES} from './study-view.js';
import {STUDY_FORMAT} from './spatial-data.js';
import {AXES} from './geo-reference.js';
import {distanceTo} from './spatial-index.js';

const words={
  fit:['検索範囲を俯瞰','Show search area'],prev:['前へ','Previous'],next:['次へ','Next'],
  title:['場所を調べる・データを重ねる','Inspect places and layers'],target:['対象','Features'],radius:['半径（m）','Radius (m)'],
  usage:['種類','Type'],height:['高さの下限（m）','Min height (m)'],origin:['高さの出典','Height source'],include:['推定した高さも含める','Include estimated heights'],
  around:['現在地の周囲を検索','Search near me'],pick:['画面で地点を指定','Pick on map'],view:['上から見る','View from above'],walk:['近くへ移動','Walk nearby'],
  overlay:['外部データを重ねる','Add a layer'],axes:['CSVの座標系','CSV coordinates'],
  hint:['CSVは lat,lon または x,z を指定。time は現地時刻、value は数値です。GeoJSON は経度・緯度の順です。','CSV columns: lat,lon or x,z. Add local time and value. GeoJSON uses longitude, latitude.'],
  import:['CSV・GeoJSON・記録','CSV, GeoJSON or study'],example:['見本を追加','Try a sample'],save:['研究記録を保存','Save study'],clear:['選択とレイヤーを消去','Clear all'],
  help:['俯瞰では屋根越しに表示します。閉じると表示を停止します。記録には読み込んだファイルの全文が入ります。復元時は同じ街を開いてください。','Orbit shows layers through roofs. Close to hide them. A saved study contains the imported files. Open the same town before restoring.'],
  picking:['調べたい地面をクリック。もう一度ボタンを押すと解除します。','Click the ground to search. Press Pick again to cancel.'],
  loaded:['読み込みました。','Loaded.'],revision:['保存時の街と一致しません。同じ版のシーンJSONを開いてください。','Town differs. Open the same scene JSON first.'],
  originError:['この街に緯度経度がありません。x,z のCSVを指定してください。','No geographic origin. Use a local x,z CSV.'],
  bad:['形式・列名・座標・時刻を確認してください。','Check format, columns, coordinates and time.'],
  size:['ファイル、地物数または座標数が上限を超えました。','File or geometry limit exceeded.'],
  crs:['座標系を確認してください。投影座標のCSVには northing と easting の列が必要です。','Check CRS. Projected CSV needs northing and easting.'],
  empty:['読めるデータがありません。','No records.'],remove:['削除','Remove'],exampleName:['見本・架空の人数','Example · synthetic counts'],
  notFound:['指定範囲に該当する地物がありません。','No matching feature in this area.'],
  out:['指定した地点は街の範囲外です。','The selected point is outside this town.'],
  access:['近くに歩ける場所が見つかりません。','No walkable location nearby.'],
  updated:['保存時の条件を戻しました。','Study conditions restored.'],newScene:['街が変わったため読み込みを中止しました。','The town changed during import.'],
  tile:['地図タイルの表示用高さ','Tile render height'],osm:['OSMの属性','OSM tag'],plateau:['PLATEAU収録値','PLATEAU attribute'],
  points:['点群から推定','Estimated from points'],rule:['生成規則から推定','Procedural estimate'],input:['入力値・出典不明','Unverified input'],
  unknown:['不明','Unknown'],auto:['列名から判定','Detect from columns'],all:['すべて','All'],area:['土地利用','Land use'],
  water:['水域','Water'],building:['建物','Buildings'],road:['表示中の道路','Rendered roads'],transport:['元の交通網','Source network'],poi:['施設・地点','Places'],
  city:['街の座標 x, z','City x, z'],twin:['Twinの地理変換 x, z','Twin geographic x, z'],
  house:['戸建て','House'],apartment:['集合住宅','Apartment'],shop:['店舗','Shop'],office:['オフィス','Office'],public:['公共施設','Public building'],
  width:['幅','Width'],levels:['階数','Floors'],kind:['用途','Use'],shopName:['店舗の候補','Possible tenant'],
  shrine:['神社','Shrine'],temple:['寺院','Temple'],
  ridgeAboveCourt:['前庭から大屋根の中央まで','Main ridge above forecourt'],
  porchAboveCourt:['前庭から車寄せの棟まで','Entrance ridge above forecourt'],
  surveyHeight:['PLATEAU 高さ属性','PLATEAU height attribute'],roofSpan:['地表から屋根頂点まで','Ground to roof apex'],
  'lod2-span':['LOD2形状から算出','From LOD2 geometry'],
  modelHeight:['専用モデルの高さ','Model height'],roof:['屋根の色','Roof colour'],landmark:['専用モデル','Landmark'],
  'from-height':['高さから推定','Estimated from height'],storeys:['階数から推定','Estimated from levels'],
  shelter:['上屋の仮定値','Assumed canopy'],recorded:['収録値','Recorded'],estimated:['推定','Estimated'],
  derived:['変換値','Derived'],provided:['入力値','Provided'],modelled:['表現上の値','Modelled'],missing:['欠測','Missing'],
  aerial:['航空写真から推定','Aerial estimate'],documented:['資料に記載','Documented'],model:['表現上の設定','Model setting'],
  'source-network':['元の交通網','Source network'],preset:['生成規則','Preset'],classification:['分類規則','Classification'],map:['地図記載幅','Mapped width'],
  'rail-clearance':['線路との間隔から推定','Track clearance'],name:['名称','Name'],tidal:['潮の干満の影響','Tidal path'],oceanFord:['海面横断の推定','Likely submerged path'],
  'submerged-ford':['海域と渡渉路の重なり','Ocean and ford overlap'],brunnel:['橋・トンネル','Bridge or tunnel'],layer:['階層','Layer'],
  source:['元の識別子','Source ID'],geometry:['輪郭による仮ID','Shape ID'],ambiguous:['結合不可','Ambiguous'],scene:['この街だけのID','Scene-local ID']
};
const ja=()=>getLanguage()==='ja';
const L=k=>Object.hasOwn(words,k)?words[k][ja()?0:1]:String(k??'—');
const el=k=>document.getElementById('study-'+k);
const D=k=>document.getElementById(k);
function options(control,keys){
  const old=control.value;
  control.replaceChildren(...keys.map(k=>new Option(L(k),k)));
  if(keys.includes(old))control.value=old;
}
const value=v=>typeof v==='number'?Number(v.toFixed(2)).toString():String(v??'—');
const hm=n=>String(Math.floor(n/3600)).padStart(2,'0')+':'+String(Math.floor(n%3600/60)).padStart(2,'0');
function facts(f){
  const p=f.fields,place=f.latLon?f.latLon.map(v=>v.toFixed(6)).join(', '):f.center.map(value).join(', ')+' m';
  const lines=[(p.landmark?.value||p.name?.value||L(f.kind))+' · '+place,L(f.identity)+' '+f.key];
  for(const k of ['height','levels','kind','modelHeight','surveyHeight','roofSpan','ridgeAboveCourt','porchAboveCourt','roof','shopName','width','lanes','brunnel','layer','oneway','tidal','oceanFord']){
    const r=p[k];
    if(!r)continue;
    const title=k==='height'?(ja()?'高さ':'Height'):L(k);
    const tag=k==='height'?(r.method==='storeys'||r.method==='shelter'?L(r.method):L(r.source)):
      k==='oceanFord'?L(r.method):k==='modelHeight'?L(r.method):k==='width'?L(r.method):
      r.source==='aerial'||r.method==='roof-section'?L(r.source):r.status==='estimated'?L('estimated'):
      r.source==='rule'?L('classification'):r.source==='tile'?'OpenMapTiles':r.source==='plateau'?'PLATEAU':L(r.source);
    const v=k==='kind'?L(r.value):value(r.value);
    lines.push(title+'  '+v+(r.unit==='m'?' m':'')+' · '+tag);
    if(r.dataset&&!lines.includes(r.dataset))lines.push(r.dataset);
    if(r.fetched&&k==='height')lines.push((ja()?'取得日 ':'Retrieved ')+String(r.fetched).slice(0,10));
  }
  return lines.join('\n');
}

// Ground picking is explicit. The ray tests the height field, not every
// facade triangle in the city, and is never evaluated on a pointer move.
function groundPoint(game,e){
  const {camera,canvas,world}=game;
  const rect=canvas.getBoundingClientRect();
  const raycaster=new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
  const {origin:p,direction:d}=raycaster.ray;
  const half=world.scene.size*.5,step=Math.max(.32,world.scene.size/1000);
  const pt=t=>[p.x+t*d.x,p.z+t*d.z];
  const above=t=>p.y+t*d.y-world.surface.heightAt(...pt(t));
  for(let t=0;t<half*10;t+=step){
    const [x,z]=pt(t);
    if(Math.max(Math.abs(x),Math.abs(z))>half)continue;
    if(above(t)>0)continue;
    let a=Math.max(0,t-step),b=t;
    for(let i=0;i<11;i++){const m=(a+b)/2;if(above(m)>0)a=m;else b=m;}
    return pt(b);
  }
  return null;
}


export function mountStudyPanel(game,lighting,download,applyConditions){
  const panel=D('study'),display=studyDisplay(game);
  const study=createStudy(null);
  let active=null,pick=false,lastFrame='',epoch=0,results=[],offset=0;
  const pageSize=60;
  const message=text=>{el('status').textContent=text;};
  const say=k=>message(L(k));
  function fail(error){
    const k=error.reason==='origin'?'originError':error.reason;
    message(L(['revision','originError','size','crs','empty','newScene'].includes(k)?k:'bad')+
      (error.row!=null?' ('+error.row+')':''));
  }
  const xy=()=>[game.player.position.x,game.player.position.z];
  const seconds=()=>Math.round(Number(D('time').value)*60)*60%86400;
  const settings=()=>({...lighting.snapshot(),preset:D('preset').value});
  function choose(yes){
    pick=!!yes;
    game.canvas.style.cursor=pick?'crosshair':'';
    el('pick').setAttribute('aria-pressed',String(pick));
    message(pick?L('picking'):'');
  }
  function draw(force=true){
    if(!panel.open||!game.world){display.clear();return;}
    const frames=study.at(seconds());
    const key=frames.map(f=>f?.active??'-').join(',');
    if(!force&&key===lastFrame)return;
    lastFrame=key;
    display.draw(frames,study.selection,active);
    const nodes=study.layers.map((l,i)=>{
      const box=document.createElement('div'),label=document.createElement('label');
      const remove=document.createElement('button'),check=document.createElement('input'),note=document.createElement('small');
      box.className='study-layer';box.style.borderLeftColor=SWATCHES[i%SWATCHES.length];
      check.type='checkbox';check.checked=l.enabled;check.onchange=()=>{study.toggle(i,check.checked);draw();};
      remove.textContent=L('remove');remove.onclick=()=>{study.remove(i);draw();};
      label.append(check,document.createTextNode(l.name));
      const frame=frames[i],q=l.counts;
      const rows=frame?.items||[],samples=rows.filter(v=>v.value!=null);
      const time=frame?.active!=null?(ja()?'記録時刻 ':'Sample ')+hm(frame.active)+' · ':'';
      note.textContent=time+(ja()?'表示 '+rows.length+'件　範囲外 '+q.outside+'　切抜 '+q.clipped+'　数値なし '+q.withoutValue:
        rows.length+' visible · '+q.outside+' outside · '+q.clipped+' clipped · '+q.withoutValue+' without value')+
        '\n'+l.crs+(samples.length?'\n'+samples.slice(0,4).map(q=>q.label+' '+value(q.value)+(q.unit?' '+q.unit:'')).join(' · '):'');
      if(l.parameters?.metric==='outline-distance'&&Number.isFinite(l.parameters.radius)){
        const m=l.parameters;
        note.textContent+='\n'+(ja()?'建物の外周までの距離 ':'Footprint radius ')+value(m.radius)+' m'+
          (Number.isSafeInteger(m.total)?' · '+m.total+(ja()?'棟':' buildings'):'');
      }
      box.append(remove,label,note);
      return box;
    });
    el('layers').replaceChildren(...nodes);
  }
  function show(){
    const f=study.selection;
    el('hits').hidden=!f;
    el('info').textContent=f?facts(f):'';
    draw();
  }
  function kinds(){
    const buildings=el('kind').value==='building';
    el('height').disabled=!buildings;el('heights').hidden=!buildings;
    const kinds=new Set();
    for(const {feature} of study.search({layer:el('kind').value}).hits)kinds.add(feature.kind);
    options(el('use'),['all',...[...kinds].sort()]);
  }
  function resultPage(first,key){
    offset=Math.max(0,Math.floor(first/pageSize)*pageSize);
    const shown=results.slice(offset,offset+pageSize);
    el('pages').hidden=results.length<=pageSize;
    el('prev').disabled=!offset;
    el('next').disabled=offset+pageSize>=results.length;
    el('page').textContent=(offset+1)+'–'+(offset+shown.length)+' / '+results.length;
    el('result').replaceChildren(...shown.map(({feature:f,distance:d})=>
      new Option(value(d)+' m · '+(f.fields.landmark?.value||f.fields.shopName?.value||f.fields.name?.value||L(f.kind))+
        (f.fields.height?' · '+value(f.fields.height.value)+' m':''),f.key)));
    const selected=shown.find(h=>h.feature.key===key)||shown[0];
    if(selected)el('result').value=selected.feature.key;
    study.select(selected?.feature.key??null);show();
  }
  function query(at=xy(),focus=null){
    if(!game.world)return;
    if(!el('radius').value || !el('radius').checkValidity() || !el('height').checkValidity())return say('bad');
    const layer=el('kind').value;
    const q={at,radius:Number(el('radius').value),layer,
      kind:el('use').value==='all'?null:el('use').value};
    if(layer==='building'){
      q.min=el('height').value===''?null:Number(el('height').value);
      q.source=el('source').value==='all'?null:el('source').value;
      q.includeEstimated=el('inferred').checked;
    }
    const {hits,total,excluded}=study.search(q);
    active=q;
    el('fit').disabled=false;
    const groups=new Map();
    if(layer==='building')for(const {feature:f} of hits){
      const k=f.fields.height?.source||'unknown';
      groups.set(k,(groups.get(k)||0)+1);
    }
    const breakdown=Array.from(groups,([k,n])=>L(k)+' '+n).join(' · ');
    el('count').textContent=(ja()?total+'件　推定値の除外 '+excluded+'件':total+' matches · '+excluded+' estimates excluded')+
      (breakdown?'\n'+breakdown:'');
    results=hits;
    resultPage(Math.max(0,hits.findIndex(h=>h.feature.key===focus)),focus);
    message(total?'':L('notFound'));
  }
  function language(){
    for(const q of panel.querySelectorAll('[data-lab]'))q.textContent=L(q.dataset.lab);
    options(el('kind'),['building','poi','road','transport','area','water']);
    options(el('source'),['all','plateau','osm','points','tile','rule','input','unknown']);
    options(el('crs'),['auto',...Object.keys(AXES)]);
    if(panel.open&&game.world){
      kinds();
      if(active)query(active.at,study.selection?.key);else show();
    }
  }
  function reset(){
    study.clear();choose(false);display.clear();active=null;lastFrame='';
    results=[];offset=0;el('fit').disabled=true;el('pages').hidden=true;
    el('layers').replaceChildren();el('result').replaceChildren();el('hits').hidden=true;
    el('count').textContent='';el('info').textContent='';
  }
  function bind(world,keep){
    epoch++;
    choose(false);display.clear();
    if(!keep)reset();
    study.setWorld(world,keep);
    panel.hidden=!world;
    if(panel.open&&world){
      kinds();
      if(active)query(active.at,study.selection?.key);
      else query();
    }
  }
  function fit(){
    if(!active||!game.world)return;
    const {world,camera,controls}=game;
    const [x,z]=active.at;
    const d=Math.min(world.scene.size*.75,Math.max(20,active.radius));
    const width=game.canvas.clientWidth;
    const margin=width>720?Math.min(.47,(D('panel').getBoundingClientRect().right+10)/width):0;
    const height=d*1.32/Math.tan(camera.fov*Math.PI/360)/Math.min(1,camera.aspect*(1-margin));
    // Shift the target so the open inspector does not cover the west edge.
    const tx=x-height*Math.tan(camera.fov*Math.PI/360)*camera.aspect*margin;
    const floor=world.surface.heightAt(x,z);
    game.setCamera('orbit');
    controls.target.set(tx,floor,z);
    camera.position.set(tx,floor+height,z+height*.08);
    controls.update();
  }
  function focus(){
    const f=study.selection;if(!f)return;
    const [x,z]=f.center,{world,camera,controls}=game;
    const d=Math.min(world.scene.size,Math.max(46,f.box[2]-f.box[0],f.box[3]-f.box[1]));
    const h=f.fields.modelHeight?.value??f.fields.height?.value??0;
    const floor=world.surface.heightAt(x,z);
    game.setCamera('orbit');
    controls.target.set(x,floor+Math.max(0,h*.38),z);
    camera.position.set(x+d*.115,floor+h+d*1.31,z+d*.74);
    controls.update();
  }
  function walk(){
    const f=study.selection;if(!f)return;
    if(f.fields.landmark && game.visitEntrance(f.fields.landmark.id)){game.canvas.focus();return;}
    const {surface}=game.world;
    const [cx,cz]=f.center;
    let best=Infinity,point=null;
    const h=surface.half,policy=D('policy').value,origin=xy();
    // Probe the accessible side of the selected perimeter. Never jump
    // across the study area because a large building has a remote centre.
    const tryPoint=(x,z)=>{
      if(Math.max(Math.abs(x),Math.abs(z))>=h-1||surface.railAt(x,z)||surface.wet.at(x,z)||
        !surface.canWalk(x,z,null,policy))return;
      const score=Math.hypot(x-origin[0],z-origin[1])+.1*Math.hypot(x-cx,z-cz);
      if(score<best&&surface.roomy(x,z,policy)){point=[x,z];best=score;}
    };
    if(f.layer!=='building'&&f.layer!=='water'&&distanceTo(f.geometry,[cx,cz])<3)tryPoint(cx,cz);
    let path=f.geometry.coordinates;
    if(f.geometry.type==='Polygon')path=path[0];
    if(f.geometry.type==='Point')path=[path];
    const step=Math.max(1,Math.ceil(path.length/32));
    for(let i=0;i<path.length;i+=step){
      const a=path[i],b=f.geometry.type==='LineString'&&i===path.length-1?a:path[(i+1)%path.length];
      for(const k of (a===b?[0]:[0,.5])){
        const x=a[0]+(b[0]-a[0])*k,z=a[1]+(b[1]-a[1])*k;
        for(const d of [2,5,9])for(let j=0;j<8;j++){
          const u=x+d*Math.sin(j*Math.PI/4),v=z+d*Math.cos(j*Math.PI/4);
          if(f.layer==='building'&&distanceTo(f.geometry,[u,v])<.9)continue;
          tryPoint(u,v);
        }
      }
    }
    if(!point||!game.goTo(...point))return say('access');
    game.canvas.focus();message('');
  }

  function save(){
    const data=JSON.stringify(study.save(settings(),{query:active||{}}));
    download(new Blob([data],{type:'application/json'}),'hakoniwa.study.json');
  }
  function applyQuery(q,selected){
    if(!Array.isArray(q.at)||q.at.length!==2||!q.at.every(n=>Number.isFinite(n)&&Math.abs(n)<=game.world.scene.size/2+1)||
      !Number.isFinite(q.radius)||q.radius<0||q.radius>2000||!q.layer)return query(xy(),selected);
    function set(select,value){
      if([...select.options].some(o=>o.value===value))select.value=value;
    }
    set(el('kind'),q.layer);kinds();
    set(el('use'),q.kind||'all');set(el('source'),q.source||'all');
    el('height').value=Number.isFinite(q.min)&&q.min>=0?q.min:'';
    el('radius').value=q.radius;el('inferred').checked=q.includeEstimated!==false;
    query(q.at,selected);
  }
  async function openFile(file){
    const version=epoch;
    message('');
    try {
      if(file.size>36*1024*1024){say('size');return;}
      const data=await file.text();
      if(version!==epoch)return say('newScene');
      const csv=/\.csv$/i.test(file.name);
      if(!csv){
        const content=JSON.parse(data.replace(/^\uFEFF/,''));
        if(content?.format===STUDY_FORMAT) {
          const c=content.conditions;
          if(!c||c.preset&&c.preset!==D('preset').value)return say('revision');
          for(const k of ['season','weather'])if(c[k]&&![...D(k).options].some(o=>o.value===c[k]))return say('bad');
          const {conditions,query:q}=study.restore(content),selected=study.selection?.key;
          await applyConditions(conditions);
          if(version!==epoch&&version+1!==epoch)return say('newScene');
          if(study.index.revision()!==content.revision){reset();say('revision');return;}
          applyQuery(q,selected);say('updated');return;
        }
      }
      study.add(data,{name:file.name,format:csv?'csv':'geojson',crs:csv?el('crs').value:'OGC:CRS84'});
      draw();say('loaded');
    } catch(error){fail(error);}
  }
  el('file').onchange=e=>{
    const file=e.target.files[0];e.target.value='';
    if(file)void openFile(file);
  };
  el('example').onclick=()=>{
    try{
      study.add(exampleLayer(game.world.scene,...xy()),{source:'synthetic',name:L('exampleName'),
        parameters:{method:'three-points',values:'synthetic counts',frames:['00:00','12:00','18:00']}});
      draw();say('loaded');
    }catch(e){fail(e);}
  };
  el('clear').onclick=reset;
  el('save').onclick=save;
  el('around').onclick=()=>{choose(false);query();};
  el('kind').onchange=()=>{el('use').value='all';kinds();query(active?.at);};
  for(const k of ['height','use','inferred','radius','source'])el(k).onchange=()=>query(active?.at);
  el('result').onchange=()=>{study.select(el('result').value);show();};
  el('view').onclick=focus;el('walk').onclick=walk;el('fit').onclick=fit;
  el('prev').onclick=()=>resultPage(offset-pageSize);
  el('next').onclick=()=>resultPage(offset+pageSize);
  el('pick').onclick=()=>choose(!pick);
  game.canvas.addEventListener('click',e=>{
    if(!pick||!panel.open||!game.world)return;
    choose(false);
    const at=groundPoint(game,e);
    if(at)query(at);else say('out');
  });
  game.canvas.addEventListener('keydown',e=>{if(pick&&e.key==='Escape')choose(false);});
  D('time').addEventListener('input',()=>{if(panel.open&&game.world)draw(false);});
  D('time').addEventListener('change',()=>{if(panel.open&&game.world)draw(false);});
  panel.ontoggle=()=>{
    if(!panel.open){choose(false);display.clear();return;}
    if(!game.world)return;
    language();if(!active)query();
  };
  language();
  return {bind,clear:reset,study,openFile,refresh:draw,language};
}

