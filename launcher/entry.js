if(!globalThis.HAKONIWA_DIRECT?.bypass){
  const el = id => document.getElementById(id);
  const direct=globalThis.HAKONIWA_DIRECT||null;
  const welcome = el('welcome'), entry = el('entry'), picker = el('first-glb');
  const touch=navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches;
  const creator = el('avatar-create').href;
  const first=entry.innerHTML;
  const transferSize=__TRANSFER_SIZE__,transferMB=Math.round(transferSize/1e6);
  // A stop contains only its public label, title image credits, camera
  // and lighting. The map itself is read separately after selection.
  const stop=(ja,en,shortJa,shortEn,caption,credit,entrance,hour,date='2026-05-18',weather='clear')=>({
    ja,en,shortJa,shortEn,caption,credit,entrance,lighting:{enabled:true,hour,date,season:'auto',weather}
  });
  const maps={
    koenji:stop('雨上がりの高円寺','Koenji after rain','高円寺','Koenji','高円寺　/　KOENJI, TOKYO',
      'Tokyo Metropolitan Government',null,18.7,'2026-05-18','after'),
    asakusa:stop('浅草寺と浅草神社','Asakusa','浅草','Asakusa','浅草　/　ASAKUSA, TOKYO',
      'PLATEAU-Ortho 2023','sensoji-hozomon',9.35),
    miyajima:stop('宮島の厳島神社','Itsukushima Shrine','宮島','Miyajima','宮島　/　MIYAJIMA, HIROSHIMA',
      '','itsukushima-shrine',14.55),
    ueno:stop('上野の博物館','Ueno museum','上野','Ueno','上野　/　UENO, TOKYO',
      'PLATEAU-Ortho 2023 · Tokyo Metropolitan Government','ueno-honkan',13+13/60),
    kiyomizu:stop('京都の清水寺','Kiyomizu-dera','清水寺','Kiyomizu','清水寺　/　KIYOMIZU-DERA, KYOTO',
      '京都市 2025 · CC BY 4.0','kiyomizu-hondo',9.35,'2026-11-05'),
    fushimi:stop('伏見稲荷大社','Fushimi Inari Taisha','伏見稲荷','Fushimi','伏見稲荷大社　/　FUSHIMI INARI, KYOTO',
      '京都市 2025 · CC BY 4.0','fushimi-inari-romon',14.25,'2026-05-24'),
    todaiji:stop('奈良の東大寺','Todai-ji','東大寺','Todai-ji','東大寺　/　TODAI-JI, NARA',
      '','todaiji-daibutsuden',14.62,'2026-10-21'),
    horyuji:stop('奈良の法隆寺','Horyu-ji','法隆寺','Horyu-ji','法隆寺　/　HORYU-JI, NARA',
      '','horyuji-chumon',13,'2026-12-26')
  };
  let choice='koenji',loaded='',client,travelling=false;
  window.HAKONIWA_START={};
  let lang, busy=false, bootOnce, creating=false;
  const text=(ja,en)=>lang==='ja'?ja:en;
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  const cat=icon('M3 12V4l5 3a13 13 0 0 1 8 0l5-3v8a9 8 0 1 1-18 0M8 12v1m8-1v1m-5 3h2');
  const draw=icon('M3 21l5-1 13-13-4-4L4 16zM14 6l4 4M9 3v6M6 6h6M15 18h6M18 15v6');
  const box=icon('M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10');
  const human=icon('M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M5 12l7-2 7 2-7 1v4l-4 5m4-5 4 5');
  const arrow='<span class="arrow" aria-hidden="true">→</span>';
  const button=(id,graphic,title,note,cls='')=>'<button type="button" id="'+id+'" class="item '+cls+'">'+graphic+'<span>'+title+'<small>'+note+'</small></span>'+arrow+'</button>';
  function render(markup,focus=true){
    entry.innerHTML=markup;
    const h=entry.querySelector('h2');
    if(focus&&h){h.tabIndex=-1;h.focus({preventScroll:true})}
    welcome.scrollTop=0;
  }
  function postcard(k){
    const card=el('postcard'),{credit,caption}=maps[k];
    for(const key of Object.keys(maps))card.classList.toggle(key,k===key);
    el('model-credit').hidden=!credit;
    el('where-map').textContent=caption;
    el('map-extra').textContent=credit;
  }
  function languages(focus=true){
    lang=null;creating=false;postcard('ueno');
    if(focus)render(first,true);
    for(const code of ['ja','en'])el('start-'+code).onclick=()=>{
      lang=code;
      document.documentElement.lang=window.HAKONIWA_START.lang=code;
      if(window.hakoniwa){el('language').value=code;el('language').dispatchEvent(new Event('change'));}
      characters();
    };
  }
  const placeName=k=>text(maps[k].ja,maps[k].en);
  const shortPlace=k=>text(maps[k].shortJa,maps[k].shortEn);
  function stops(){
    return '<div class="stops" role="group" aria-label="'+text('出発地','Start in')+'"><small>'+text('出発地','Start in')+'</small>'+
      Object.keys(maps).map(k=>'<button type="button" data-start="'+k+'" aria-label="'+placeName(k)+'"><span>'+placeName(k)+'</span><span class="short">'+shortPlace(k)+'</span></button>').join('')+'</div>';
  }
  function destination(k){
    choice=k;postcard(k);
    entry.querySelectorAll('[data-start]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.start===k));
      b.onclick=()=>destination(b.dataset.start);
    });
  }
  function characters(message='',failedStarter=false){
    creating=false;
    render('<p class="step"><b>02</b> / 02</p><h2>'+text('誰と街を歩きますか？','Who will explore the city?')+'</h2>'+stops()+
      button('takanyan',cat,text('たかにゃんで始める','Play as Takanyan'),direct?text('高精細版 HD-03 を読み込みます。','Load the included HD-03 model.'):text('HD-03 · 初回は約'+transferMB+' MBをダウンロードします。','HD-03 · About '+transferMB+' MB on first use.'),'main')+
      fileOption()+
      button('plain',human,text('標準の人間で始める','Play as the standard human figure'),text('軽量な標準の棒人間。モデルの読込は不要。','The lightweight built-in figure; no model download.'))+
      '<p class="choice-links"><a id="make" target="_blank" rel="noopener noreferrer" href="'+creator+'">'+text('Image2Playable でGLBを作る','Create a GLB with Image2Playable')+' ↗</a> · <a href="'+(direct?.licenseUrl||'TAKANYAN-LICENSE.md')+'" target="_blank" rel="noopener noreferrer">'+text('たかにゃん利用条件（テスト・研究・紹介画像や動画の共有可／素材再配布禁止）','Takanyan terms (testing, research & promo sharing allowed, no asset redistribution)')+'</a></p>'+
      back(text('言語を選び直す','Change language')));
    destination(choice);
    el('problem').textContent=message;
    el('takanyan').onclick=()=>launch();
    el('make').onclick=()=>{setTimeout(returnHere,0)};
    el('choose').onclick=()=>picker.click();el('back').onclick=()=>languages();
    el('plain').onclick=()=>launch(null,true);
  }
  function back(s){return '<button class="back" id="back">← '+s+'</button>'}
  function fileOption(){
    return button('choose',box,creating?text('作ったGLBを選ぶ','Choose your new GLB'):text('手持ちのGLBを使う','Use an existing GLB'),touch?text('タップしてGLBファイルを選びます。','Tap to choose a .glb file.'):text('GLBを選ぶか、ここにドロップ。','Choose a .glb file or drop it here.'))+'<p id="problem" role="alert"></p>';
  }
  function returnHere(){
    if(busy||!lang)return;
    creating=true;
    render('<p class="step">IMAGE2PLAYABLE</p><h2>'+text('作ったキャラクターで始める','Bring your character to town')+'</h2><p>'+
      text('別タブでキャラクターを作り、GLBをダウンロードしてください。この画面に戻って、そのファイルを選びます。','Create your character in the new tab and download the GLB. Return here and choose that file.')+'</p>'+
      fileOption()+'<a class="back" target="_blank" rel="noopener noreferrer" href="'+creator+'">'+text('Image2Playable をもう一度開く','Open Image2Playable again')+' ↗</a>'+back(text('キャラクター選択に戻る','Back to character selection')));
    el('choose').onclick=()=>picker.click();el('back').onclick=()=>characters();
  }
  const pause=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  function loading(label){
    render('<p class="step"><b>'+text('街の準備','Loading')+'</b></p><h2 role="status">'+label+'</h2><progress aria-label="'+text('読み込み','Loading')+'"></progress>'+
      '<output id="size-progress"></output><p class="hint">'+(touch?text('左のパッドで移動。外側まで倒すと走ります。右のボタンでジャンプ、画面をドラッグして見回します。','Drag the left pad to walk, push to its edge to run and tap Jump on the right. Drag the view to look around.'):text('移動は WASD または矢印キー、走るときは Shift、ジャンプはスペースキー。','Move with WASD or the arrow keys. Hold Shift to run and press Space to jump.'))+'</p>');
  }
  // Only selected maps and the explicitly chosen character leave the server.
  async function town(key){
    if(!Object.hasOwn(maps,key))throw Error('Unknown sample');
    const raw=direct?direct.town(key):await (async()=>{const r=await fetch(key+'.json',{redirect:'error'});if(!r.ok)throw Error('Map unavailable');return r.json()})();
    if(!Array.isArray(raw.center)||raw.format!=='hakoniwa-raw-v1')throw Error('Invalid sample');
    return raw;
  }
  function look(k){
    const g=window.hakoniwa.game;
    const entrance=maps[k].entrance;
    if(entrance){
      if(!g.visitEntrance(entrance))g.setCamera('follow');
      return;
    }
    // The search centre is under the railway. Start in the mapped lane to
    // the south of the station with a straight unobstructed camera path.
    const dx=-.26,dz=.966;
    if(!g.goTo(-20+dx*4.5,25+dz*4.5)){g.setCamera('follow');return;}
    const p=g.player.position;
    g.controls.target.set(p.x,p.y+1.32,p.z);
    g.camera.position.set(p.x-dx*4.5,p.y+1.98,p.z-dz*4.5);
    g.controls.update();g.face(dx,dz);
  }
  function resources(){
    if(!bootOnce)return Promise.all([direct?direct.app:import('./game.js'),direct?Promise.resolve():import('./assets.js'),town(choice)]);
    return loaded!==choice?town(choice):null;
  }
  async function ready(files){
    if(!bootOnce){
      const [{default:app},_,raw]=files;
      window.HAKONIWA_START={raw,lighting:maps[choice].lighting,lang};
      bootOnce=app.boot();
      client=await bootOnce;
      if(!window.hakoniwa?.state.world||!client)throw Error('City unavailable');
      delete window.HAKONIWA_START.raw;
      loaded=choice;
    }else if(loaded!==choice){
      await client.showTown(files,maps[choice].lighting);loaded=choice;
    }
    look(choice);
  }
  function mountStops(){
    const row=document.createElement('div');row.id='destinations';
    const heading=document.createElement('b'),status=document.createElement('span');
    status.setAttribute('role','status');row.append(heading,document.createElement('br'));
    const buttons=Object.keys(maps).map(k=>{
      const b=document.createElement('button');b.type='button';b.dataset.destination=k;
      b.onclick=async()=>{
        if(travelling)return;
        if(window.hakoniwa.game.recording){status.textContent=text('移動する前に録画を停止してください。','Stop recording before switching places.');return;}
        travelling=true;
        const t=status.textContent=text('街を切り替えています…','Switching places…');
        buttons.forEach(button=>button.disabled=true);
        try{
          const data=await town(k);
          if(window.hakoniwa.game.recording)throw Error('Busy');
          await client.showTown(data,maps[k].lighting);loaded=k;
          look(k);
          if(!el('panel').classList.contains('closed'))el('toggle').click();
          if(status.textContent===t)status.textContent='';
          window.hakoniwa.game.canvas.focus();
        }catch(e){
          status.textContent=text('街を切り替えられませんでした。もう一度お試しください。','Could not switch places. Try again.');
        }finally{travelling=false;buttons.forEach(button=>button.disabled=false);}
      };
      row.append(b);return b;
    });
    row.append(status);
    el('sample').parentElement.after(row);
    const update=()=>{
      lang=el('language').value;
      heading.textContent=text('収録した街に移動','Visit a bundled place');
      for(const button of buttons)button.textContent=placeName(button.dataset.destination);
    };
    el('language').addEventListener('change',update);
    update();
  }
  // The streamed binary contains a zlib-compressed GLB. Only the selected
  // starter can trigger this fetch. Avoid an additional 90 MB concatenation.
  async function starterFile(controller){
    const {signal}=controller;
    const cancel=document.createElement('button');
    cancel.type='button';cancel.className='back';cancel.id='stop-download';
    cancel.textContent=text('読み込みを中止してキャラクターを選び直す','Cancel and choose a different character');
    cancel.onclick=()=>{
      controller.abort();cancel.disabled=true;
      cancel.textContent=text('中止しています…','Cancelling…');
    };
    entry.append(cancel);
    try{
      const response=direct?direct.starterResponse(signal):await fetch('character.bin',{cache:'no-cache',redirect:'error',signal});
      if(!response.ok)throw Error('Starter unavailable');
      const size=__STARTER_SIZE__,bytes=new Uint8Array(size),meter=entry.querySelector('progress'),label=el('size-progress');
      meter.max=transferSize;
      let position=0,received=0,last=-1;
      const push=chunk=>{
        if(position+chunk.length>size)throw Error('Invalid model size');
        bytes.set(chunk,position);position+=chunk.length;
      };
      const tick=chunk=>{
        received+=chunk.length;
        if(received>transferSize)throw Error('Invalid download size');
        const tenth=Math.floor(received/100000);
        if(tenth!==last){
          last=tenth;meter.value=received;
          label.textContent=(received/1e6).toFixed(1)+' / '+(transferSize/1e6).toFixed(1)+' MB';
        }
      };
      if(response.body && window.DecompressionStream && window.TransformStream){
        const stream=response.body
          .pipeThrough(new TransformStream({transform(b,c){tick(b);c.enqueue(b)}}))
          .pipeThrough(new DecompressionStream('deflate'));
        const reader=stream.getReader();
        for(;;){
          const {value,done}=await reader.read();
          if(done)break;
          push(value);
        }
      }else{
        const {Unzlib}=await (direct?direct.fflate():import('./vendor/fflate.module.js'));
        const unpack=new Unzlib(push);
        if(response.body){
          const reader=response.body.getReader();
          for(;;){
            const {value,done}=await reader.read();
            if(done)break;
            tick(value);unpack.push(value,false);
          }
          unpack.push(new Uint8Array(),true);
        }else{
          const all=new Uint8Array(await response.arrayBuffer());
          tick(all);unpack.push(all,true);
        }
      }
      if(signal.aborted)throw new DOMException('Cancelled','AbortError');
      if(position!==size||received!==transferSize)throw Error('Incomplete starter');
      return {arrayBuffer:async()=>bytes.buffer};
    }finally{cancel.remove()}
  }
  // The stick owns one pointer. Another finger can jump or orbit the
  // camera without ever stealing the stick or leaving a movement key down.
  function mountPad(game){
    const pad=document.createElement('div');
    pad.id='walk-pad';
    pad.innerHTML='<div id="stick-zone" role="group"><span id="stick-nub"></span><span id="gait"></span></div>'+
      '<button type="button" id="touch-jump"><svg width="26" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10l7-7 7 7m-7-7v13M5 21h14"/></svg><span></span></button>';
    el('bar').prepend(pad);document.body.classList.add('touch-play');
    const zone=el('stick-zone'),nub=el('stick-nub'),gait=el('gait'),jump=el('touch-jump');
    let id=null,centerX,centerY,radius,run=false;
    function labels(){
      zone.setAttribute('aria-label',text('移動。外側で走る','Move. Drag to the edge to run'));
      jump.lastChild.textContent=text('ジャンプ','Jump');
      gait.textContent=id==null?text('移動','Move'):run?text('走る','Run'):text('歩く','Walk');
    }
    labels();el('language').addEventListener('change',labels);
    const move=e=>{
      if(e.pointerId!==id)return;
      const x=e.clientX-centerX,y=e.clientY-centerY,l=Math.hypot(x,y);
      const mag=Math.min(radius,l)/Math.max(l,1);
      nub.style.transform='translate('+x*mag+'px,'+y*mag+'px)';
      run=l>radius*(run?.81:.97);
      zone.classList.toggle('running',run);
      const dead=l<radius*.22;
      game.walkInput(dead?0:x/l,dead?0:-y/l,run);
      const label=dead?text('移動','Move'):run?text('走る','Run'):text('歩く','Walk');
      if(gait.textContent!==label)gait.textContent=label;
    };
    function stop(e){
      if(id===null || (e?.pointerId!=null && id!==e.pointerId))return;
      const prev=id;id=null;run=false;
      if(zone.hasPointerCapture(prev))zone.releasePointerCapture(prev);
      nub.style.transform='';zone.classList.remove('running');labels();game.walkInput();
    }
    zone.onpointerdown=e=>{
      if(id!==null || e.button!==0)return;
      e.preventDefault();game.canvas.focus({preventScroll:true});
      const b=zone.getBoundingClientRect();
      centerX=b.left+b.width/2;centerY=b.top+b.height/2;radius=b.width*.32;
      zone.setPointerCapture(e.pointerId);id=e.pointerId;move(e);
    };
    zone.onpointermove=move;
    zone.onlostpointercapture=zone.onpointerup=zone.onpointercancel=stop;
    jump.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();game.requestJump();
    };
    jump.onclick=e=>{if(e.detail===0)game.requestJump()};
    addEventListener('blur',()=>stop());
    addEventListener('resize',()=>stop());
    document.addEventListener('visibilitychange',()=>stop());
    el('toggle').addEventListener('click',()=>stop());
    game.canvas.addEventListener('blur',()=>stop());
  }
  async function launch(file,plain=false){
    if(busy||!lang)return;
    busy=true;
    if(el('problem'))el('problem').textContent='';
    let building=false,transfer=null;
    try{
      if(file){
        const header=new DataView(await file.slice(0,12).arrayBuffer());
        if(header.byteLength!==12||header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==file.size)throw Error('Invalid GLB');
      }
      const starter=!file&&!plain;
      loading(starter?text('街とたかにゃんを準備しています','Loading the city and Takanyan…'):text('街を準備しています','Building the city…'));
      await pause();
      // Fetch the engine and map in parallel, but do not instantiate a
      // world while a cancellable download is pending. A retry can use the
      // cached modules without inheriting any half-initialized game state.
      const city=Promise.resolve(resources()).catch(error=>{building=true;throw error});
      if(starter)transfer=new AbortController();
      const [files,data]=await Promise.all([city,starter?starterFile(transfer):file]);
      if(starter){
        loading(text('街を準備しています','Building the city…'));
        await pause();
      }
      building=true;
      await ready(files);building=false;
      if(!plain){
        loading(text('キャラクターを配置しています','Putting your character in the city…'));
        await pause();
        if(!await client.loadCharacter(data))throw Error('No avatar');
      }
      mountStops();
      if(touch)mountPad(window.hakoniwa.game);
      if(!el('panel').classList.contains('closed'))el('toggle').click();
      document.body.classList.remove('starting');
      welcome.remove();
      window.hakoniwa.game.canvas.focus();
    }catch(error){
      busy=false;
      const cancelled=!building&&transfer?.signal.aborted;
      transfer?.abort();
      if(cancelled||error.name==='AbortError'){characters();return;}
      console.warn('Startup',error);
      if(building){
        const failed=!!bootOnce&&!window.hakoniwa?.state.world;
        render('<h2>'+text('街を読み込めませんでした','Unable to load the city')+'</h2><p class="hint">'+
          text('通信状態と、ブラウザでWebGL 2が使えるかをご確認ください。','Check your connection and WebGL 2 support.')+
          '</p><button id="retry" class="back">'+text('もう一度試す','Try again')+'</button>'+(failed?'':back(text('キャラクター選択に戻る','Back to character selection'))));
        el('retry').onclick=()=>location.reload();
        if(!failed)el('back').onclick=()=>characters();
        return;
      }
      const msg=file?text('GLBを読み込めませんでした。別のファイルを選んでください。','Could not read this GLB. Choose another file.'):text('たかにゃんを読み込めませんでした。もう一度お試しください。','Could not load Takanyan. Please try again.');
      if(creating){returnHere();el('problem').textContent=msg}else characters(msg,!file);
    }
  }
  function select(files){
    if(!lang||busy||!el('problem'))return;
    if(files.length!==1||!/[.]glb$/i.test(files[0].name)){el('problem').textContent=text('GLBファイルを1つ選んでください。','Choose one .glb file.');return}
    launch(files[0]);
  }
  picker.onchange=()=>{const files=Array.from(picker.files);picker.value='';if(files.length)select(files)};
  welcome.ondragover=e=>{e.preventDefault();if(!busy&&lang)welcome.classList.add('dragging')};
  welcome.ondragleave=e=>{if(!welcome.contains(e.relatedTarget))welcome.classList.remove('dragging')};
  welcome.ondrop=e=>{e.preventDefault();welcome.classList.remove('dragging');select(e.dataTransfer.files)};
  welcome.addEventListener('keydown',e=>e.stopPropagation());
  languages(false);
}
