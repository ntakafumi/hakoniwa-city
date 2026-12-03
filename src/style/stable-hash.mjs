// v8.99: the random numbers of the picture's formulas (where a cloud is, which stone is a shade darker, where a raindrop lands).
// They were made as fract(sin(…) * 43758.5453). A graphics card works its sine out in its own way, and that formula magnifies the
// last digits of it: so two computers could draw different clouds, and a weak card can draw stripes instead of chance.
// These are made from whole-number arithmetic only (the bits of the numbers, stirred): every card gives the same answer.
// (The stirring is the last step of MurmurHash3 by Austin Appleby, which is in the public domain.)
const STIR = 'h^=h>>16;h*=0x85ebca6bu;h^=h>>13;h*=0xc2b2ae35u;h^=h>>16;', BITS = v => `(${v}==0.?0u:floatBitsToUint(${v}))`;   // (−0 and +0 are one place)
/** GLSL: `float name(vec2 p)` → 0…1, the same on every graphics card. It stands alone, so that several can live in one shader under their own names. */
export const stableHash2 = name => `float ${name}(vec2 p){uint h=${BITS('p.y')}+0x9e3779b9u;${STIR}h^=${BITS('p.x')};${STIR}return float(h>>8)*5.9604644775390625e-8;}`;
/** GLSL: `float name(vec3 p)` → 0…1 */
export const stableHash3 = name => `float ${name}(vec3 p){uint h=${BITS('p.z')}+0x9e3779b9u;${STIR}h^=${BITS('p.y')}+0x7f4a7c15u;${STIR}h^=${BITS('p.x')};${STIR}return float(h>>8)*5.9604644775390625e-8;}`;

// the same arithmetic here, for the tests (and for anyone who wants the picture's chance on the CPU)
const f = new Float32Array(1), u = new Uint32Array(f.buffer), bits = v => { f[0] = v; return f[0] === 0 ? 0 : u[0]; };
const stir = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
export const stableValue2 = (x, y) => (stir(stir((bits(y) + 0x9e3779b9) >>> 0) ^ bits(x)) >>> 8) / 16777216;
export const stableValue3 = (x, y, z) => (stir(stir(stir((bits(z) + 0x9e3779b9) >>> 0) ^ ((bits(y) + 0x7f4a7c15) >>> 0)) ^ bits(x)) >>> 8) / 16777216;
