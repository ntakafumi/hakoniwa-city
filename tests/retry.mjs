import assert from 'node:assert/strict';
import { geocode, fetchTerrain } from '../src/fetch.js';

const original = globalThis.fetch;
try {
  let calls = 0;
  const tile = Array(256).fill(Array(256).fill('22').join(',')).join('\n');
  globalThis.fetch = async (url, options) => {
    assert.ok(options.signal);
    if (++calls === 1) throw new Error('network offline');
    return new Response(tile);
  };
  const location = [35.3067, 139.5006, 100];
  assert.equal(await fetchTerrain(...location), null);
  const restored = await fetchTerrain(...location);
  assert.equal(restored.minElevation, 22);
  const hits = calls;
  assert.deepEqual(await fetchTerrain(...location), restored);
  assert.equal(calls, hits);
  assert.equal(await fetchTerrain(48.86, 2.35, 100), null);
  assert.equal(calls, hits);
  globalThis.fetch = async () => Response.json({ elevation: Array(9).fill(null) });
  assert.equal(await fetchTerrain(48.86, 2.35, 100, {allowGlobal:true}), null);
  globalThis.fetch = async () => new Response('busy', {status:429});
  await assert.rejects(geocode('Kamakura'), /429/);
  globalThis.fetch = async () => Response.json([null,{display_name:'Paris',lat:'48.86',lon:'2.35'}]);
  assert.deepEqual(await geocode('Paris'), [{name:'Paris',lat:48.86,lon:2.35}]);
  console.log('Elevation retry, cache, global fallback and search recovery passed');
} finally { globalThis.fetch = original; }
