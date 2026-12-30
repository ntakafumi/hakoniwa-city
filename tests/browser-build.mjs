import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {compactSource} from '../tools/compact-source.mjs';

const header=/<header>\s*<h1>\s*<img class="city-logo" src="([^"]+)" alt="HakoniwaCity"[^>]*>\s*<\/h1>/;
const file=path=>new URL('../'+path,import.meta.url);
const src=readFileSync(file('index.html'),'utf8').match(header)?.[1];
assert.equal(src,'docs/logo/hakoniwa-city.svg');
const original=readFileSync(file(src));
assert.match(original.toString(),/#ffd76a/i,'yellow City lettering');
assert.match(original.toString(),/#ff7f66/i,'small tile above City');
const dist=file('dist/hakoniwa.html');
if(existsSync(dist)){
  const html=readFileSync(dist,'utf8');
  const standalone=html.match(header)?.[1];
  assert.ok(standalone==='data:image/svg+xml;base64,'+original.toString('base64'),
    'standalone logo differs from source, run npm run build');
}

// Whitespace in shader strings, text templates, continued strings and
// license notices must survive browser packaging. Keep line numbers.
const source=['// module header','  const a = 1','  // local explanation','  const b = 2',
  '  // Maps © OpenStreetMap contributors','  // under ODbL 1.0',
  '  const shader = `',
  '    // shader','    p.y += 1.;','  `;'].join('\n');
const result=compactSource(source).split('\n');
assert.equal(result.length,source.split('\n').length);
assert.equal(result[0],'// module header');
assert.equal(result[1],'const a = 1');
assert.equal(result[2],'');
assert.deepEqual(result.slice(4,6),source.split('\n').slice(4,6));
assert.deepEqual(result.slice(6),source.split('\n').slice(6));
for(const multiline of ["const t = 'a\\\n    // not a JS comment';", '/*\n  // preserved\n*/',
  'var x = 0;\n// comment\u2028var y = 1;', 'const a = `text\n${`nested`}\n    // keep\n`;']){
  assert.equal(compactSource(multiline),multiline);
}
console.log('Official wordmark and distribution source checks passed');
