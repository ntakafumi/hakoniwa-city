import assert from 'node:assert/strict';
import {countryCode,japaneseDetails,streetProps,selectedPlace} from '../src/local-details.js';
import {geocode} from '../src/fetch.js';
const preset={name:'japan-city',props:{utilityPole:{spacing:25},streetLamp:{spacing:40}}};
for (const center of [[35.68,139.77],[26.22,127.72],[34.6,135.5],[43.06,141.35],[24.34,124.16]]) {
  assert.equal(japaneseDetails({center},preset),true);
}
for (const center of [[40.75,-73.98],[51.5,-0.1],[35.1,129.03],[-33.86,151.2],[25.05,121.5]]) {
  assert.equal(japaneseDetails({center},preset),false);
  assert.equal(streetProps({center},preset).utilityPole,null);
  assert.equal(streetProps({center},preset).streetLamp.spacing,40);
}
assert.equal(streetProps({},preset).utilityPole.spacing,25);
assert.equal(japaneseDetails({center:[35.68,139.77],countryCode:'kr'},preset),false);
assert.equal(japaneseDetails({center:[35.68,139.77]}, {...preset,localDetails:'neutral'}),false);
assert.equal(japaneseDetails({center:[51.5,-0.1]}, {...preset,name:'kyoto'}),true);
assert.equal(countryCode('JP'),'jp');
assert.equal(countryCode('unknown'),null);
assert.equal(countryCode(['jp']),null);
const original=globalThis.fetch;
try {
  globalThis.fetch=async(url)=>{
    assert.equal(new URL(url).searchParams.get('addressdetails'),'1');
    return {ok:true,json:async()=>[{lat:'51.5',lon:'-0.1',display_name:'London',address:{country_code:'GB'}}]};
  };
  const [place]=await geocode('London');
  assert.equal(selectedPlace(place,51.5,-.1).countryCode,'gb');
  assert.equal(selectedPlace(place,35.68,139.77),null);
} finally {globalThis.fetch=original;}
console.log('local details OK');
