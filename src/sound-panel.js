import {getLanguage} from './i18n.js';
import {createTownSound} from './soundscape.js';

const labels={
  title:['音の設定','Sound settings'],master:['音を有効にする','Enable sound'],
  ambience:['環境音','Ambience'],music:['BGM','Music'],effects:['足音と効果音','Effects'],
  mute:['消音','Mute'],file:['手元の曲を選ぶ','Choose local music'],reset:['音源を外す','Remove audio files'],
  help:['手元の曲を1つ選ぶと、街で繰り返し再生します。音はこの端末だけで再生し、録画や街のデータに含めません。',
    'Choose one track to loop while exploring. Audio plays locally and stays out of recordings and town files.'],
  enabled:['再生中','Sound on'],off:['消音中','Sound off'],reading:['読み込み中…','Loading…'],
  custom:['手元の音源を使用中','Using local audio'],error:['音源を開けませんでした。前の設定を保ちます。','Could not open this audio. Your previous settings are unchanged.'],
  unavailable:['音を使用できません。探索は続けられます。','Sound unavailable. You can keep exploring.']
};
const get=k=>document.getElementById('audio-'+k);
const local=k=>labels[k][getLanguage()==='ja'?0:1];
export function mountSoundPanel(shared=null){
  let note='off',ticket=0;
  const tell=k=>{note=k;get('status').textContent=local(k);};
  function fault(k){if(k==='unavailable'){get('on').checked=false;get('file').disabled=true;tell(k);}}
  const sound=shared||createTownSound({report:fault});
  const keys=['ambience','effects','music'];
  const controls=get('levels');
  // The host may deny storage to embedded pages. Never save the master switch or the track.
  const preference='hakoniwa.audio.levels.v1';
  try{
    const stored=JSON.parse(localStorage.getItem(preference));
    for(const k of keys)if(stored?.[k]&&typeof stored[k]==='object')sound.setChannel(k,stored[k]);
  }catch{}
  function saveLevels(){
    try{localStorage.setItem(preference,JSON.stringify(sound.snapshot().channels));}catch{}
  }
  const initial=sound.snapshot().channels;
  for(const k of keys){
    const row=document.createElement('div');
    row.className='audio-level';
    const label=document.createElement('label');label.htmlFor='audio-'+k;label.dataset.sound=k;
    const gain=document.createElement('input');
    Object.assign(gain,{id:label.htmlFor,type:'range',min:'0',max:'100',step:'1',
      value:String(Math.round(initial[k].volume*100))});
    const value=document.createElement('output');value.textContent=gain.value+'%';
    const mute=document.createElement('input');mute.type='checkbox';mute.id=gain.id+'-mute';
    const muteLabel=document.createElement('label');muteLabel.className='audio-check';
    const span=document.createElement('span');span.dataset.sound='mute';
    muteLabel.append(mute,span);
    gain.disabled=mute.checked=initial[k].muted;
    mute.onchange=()=>{gain.disabled=mute.checked;sound.setChannel(k,{muted:mute.checked});saveLevels();};
    gain.onchange=saveLevels;
    gain.oninput=()=>{sound.setChannel(k,{volume:Number(gain.value)/100});value.textContent=gain.value+'%';};
    row.append(label,gain,value,muteLabel);controls.append(row);
  }
  function status(){
    const s=sound.snapshot();
    get('on').checked=s.enabled;get('file').disabled=!s.active;
    get('reset').disabled=!s.samples;
    tell(s.enabled?s.samples?'custom':'enabled':'off');
  }
  function language(){
    for(const e of document.querySelectorAll('[data-sound]'))e.textContent=local(e.dataset.sound);
    for(const k of keys)get(k+'-mute').setAttribute('aria-label',local(k)+' '+local('mute'));
    tell(note);
  }
  get('on').onchange=async()=>{
    const requested=get('on').checked;
    const ok=await sound.enable(requested);
    status();
    if(requested&&!ok&&!sound.snapshot().enabled)tell('unavailable');
  };
  get('file').onchange=async()=>{
    const token=++ticket,files=Array.from(get('file').files);
    get('file').value='';if(!files.length)return;
    get('reset').disabled=false;tell('reading');
    try{await sound.localFiles(files);if(ticket===token)status();}
    catch{if(ticket===token){status();tell('error');}}
  };
  get('reset').onclick=()=>{ticket++;sound.resetMedia();status();};
  document.addEventListener('visibilitychange',async()=>{
    await sound.pause(document.hidden);
    if(!document.hidden)status();
  });
  window.addEventListener('pagehide',e=>{
    if(e.persisted)void sound.pause(true);
    else void sound.dispose();
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)void sound.pause(document.hidden);});
  language();status();
  return {sound,language};
}
