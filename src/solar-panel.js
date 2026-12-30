import { t } from './i18n.js';
import { localFrame } from './coordinates.js';
import { suggestZone, sunForHour, localDateTime, seasonForDate } from './solar.js';

const id = key => document.getElementById(key);
const digits = n => String(n).padStart(2,'0');
const clock = m => digits(Math.floor(m/60))+':'+digits(m%60);
const offsetText = m => 'UTC'+(m<0?'−':'+')+clock(Math.abs(m));

// Dates represent local civil days in the town. The device's own offset is never reused.
export function solarPanel() {
  const enabled=id('solar-on'),date=id('solar-date'),offset=id('solar-offset'),time=id('time');
  const manual=id('solar-manual'),now=id('solar-now'),zoneLabel=id('solar-zone-label'),report=id('solar-report');
  let center=null,zone=null,place='',dateChosen=false;
  function readSettings() {
    if (!enabled.checked || !center || !date.value) return null;
    if (manual.checked && (offset.value==='' || !offset.validity.valid)) return null;
    return {center,date:date.value,...(manual.checked?{offsetMinutes:Math.round(Number(offset.value)*60)}:{zone})};
  }
  function update() {
    const hour=Math.round(Number(time.value)*60)/60;
    id('time-label').textContent=clock(Math.round(hour*60));
    const settings=readSettings(),sun=sunForHour(settings,hour);
    offset.disabled=!manual.checked;
    now.disabled=!center || (!manual.checked&&!zone);
    id('solar-controls').hidden=!enabled.checked;
    if (sun && !manual.checked) offset.value=sun.offsetMinutes/60;
    zoneLabel.textContent=manual.checked?t('solar.manual'):zone?t('solar.guess',{zone}):t('solar.noZone');
    report.textContent=!enabled.checked?'':!center?t('solar.noMap'):!sun?t('solar.unavailable'):
      t('solar.position',{utc:offsetText(sun.offsetMinutes),a:sun.azimuth.toFixed(1),h:sun.altitude.toFixed(1)});
    const selected=id('season').value;
    const season=selected!=='auto'?selected:sun?seasonForDate(center,date.value):'spring';
    return {time:hour,season,seasonAuto:selected==='auto',weather:id('weather').value,solar:sun?settings:null};
  }
  function setPlace(scene) {
    const frame=localFrame(scene?.center);
    center=frame?[frame.lat,frame.lon]:null;
    const key=center?center.join(',')+'|'+(scene.countryCode||''):'-';
    if (key!==place) {
      if (place) manual.checked=false;
      zone=suggestZone(center,scene?.countryCode);
      if (!dateChosen && (!date.value || place)) date.value=(localDateTime(Date.now(),zone) || localDateTime(Date.now(),'UTC')).date;
      place=key;
    }
    return update();
  }
  function restore(v) {
    if (!v || typeof v!=='object') return;
    if (typeof v.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date)) {date.value=v.date;dateChosen=true;}
    if (typeof v.enabled==='boolean') enabled.checked=v.enabled;
    if (Number.isFinite(v.hour) && v.hour>=0 && v.hour<=24) time.value=v.hour;
    if (Number.isInteger(v.offsetMinutes) && v.offsetMinutes>=-720 && v.offsetMinutes<=840) {
      manual.checked=true;
      offset.value=v.offsetMinutes/60;
    } else manual.checked=false;
    for(const key of ['season','weather']) if ([...id(key).options].some(o=>o.value===v[key])) id(key).value=v[key];
    place='';
  }
  function snapshot() {
    const selected=readSettings();
    return {enabled:enabled.checked,date:date.value,zone:selected?.zone??null, hour:Math.round(Number(time.value)*60)/60,
      offsetMinutes:selected?.offsetMinutes ?? null, season:id('season').value,weather:id('weather').value};
  }
  function bind(commit,preview) {
    time.oninput=()=>preview(update());
    time.onchange=()=>{clearTimeout(timer);update();commit();};
    enabled.onchange=manual.onchange=()=>{clearTimeout(timer);update();commit();};
    // Do not rebuild the entire town while typing the year or a fractional offset.
    let timer;
    for (const field of [date,offset]) {
      field.oninput=()=>{clearTimeout(timer);if(field===date)dateChosen=true;};
      field.onchange=()=>{clearTimeout(timer);if(field===date)dateChosen=true;update();timer=setTimeout(commit,450);};
    }
    now.onclick=()=>{
      clearTimeout(timer);
      const local=localDateTime(Date.now(),zone,manual.checked && offset.value!==''?Number(offset.value)*60:null);
      if (!local || (manual.checked && (!offset.value || !offset.validity.valid))) {update();return;}
      date.value=local.date; dateChosen=false; time.value=local.hour;
      update();commit();
    };
  }
  return {setPlace,update,bind,snapshot,restore};
}
