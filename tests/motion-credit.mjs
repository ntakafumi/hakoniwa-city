import {strict as assert} from 'node:assert';
import {motionCredits} from '../src/style/avatar-motion.js';
const a={motion_attribution:'Taka tuned game-motion reference by Takafumi Nakanishi',motion_license:'CC-BY-4.0',motion_license_url:'https://creativecommons.org/licenses/by/4.0/',takanyan:'HD-03'};
assert.deepEqual(motionCredits(a),[a.motion_attribution,'Adapted for the Takanyan rig · CC-BY-4.0 · '+a.motion_license_url]);
assert.deepEqual(motionCredits(undefined),[]);
assert.deepEqual(motionCredits({credit:'without terms'}),[]);
assert.deepEqual(motionCredits({motion_credit:'Alice',motion_attribution:'Bob',motion_license:'CC0',motion_license_url:'file:///tmp/tmp'}),['Alice','CC0']);
assert.deepEqual(motionCredits({credit:'Team',motion_license:'Internal'}),['Team','Internal']);
console.log('Motion credit, adaptation, original aliases and empty metadata passed');
