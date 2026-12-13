import assert from 'node:assert/strict';
import {shopLight} from '../src/style/shop-light.js';
assert.equal(shopLight(undefined),undefined);
assert.equal(shopLight('unknown'),undefined);
assert(shopLight('pharmacy').level>shopLight('pub').level);
assert(shopLight('bakery').depth<shopLight('supermarket').depth);
assert.notEqual(shopLight('cafe').tint,shopLight('clinic').tint);
console.log('Store illumination and unknown trade fallback passed');
