// Ported from the renderer of TakaBounce Campus 3D (v8).
// v7 presentation layer: HDR scene buffer, ambient occlusion, bloom and a
// per-weather colour grade. Built on Three.js core only, so the package still
// runs from `python3 server.py` (and Colab) with no build step or extra download.
import * as T from 'three';

// A finish may change the look of a weather: FINISH_LOOK[finish][weather] is laid over WEATHER_LOOK[weather].
export const FINISH_LOOK = {
  real: {
    sunny: { exposure: 1.04, contrast: 1.035, saturation: .92, ao: 1.34, tint: [1.01,1,.985], bloom: .13, threshold: 1.15, vignette: .13, air: .00145 },
    rain: { exposure: 1.08, saturation: .86, contrast: 1.045, ao: 1.08, bloom: .19, air: .0021 },
    snow: { saturation: .86, ao: .82, bloom: .2, air: .0026 },
    night: { saturation: .82, ao: .87, bloom: .41, contrast: 1.015, tint: [1.035,1,.965] },
  },
  // 'crisp': a clear day seen sharply — deeper colour and more contrast, with the shade kept readable (the light itself is in play.js: FINISH_LIGHT)
  crisp: { sunny: { exposure: 1.1, contrast: 1.12, saturation: 1.16, ao: 1.25, tint: [1.045, 1.0, 0.94] } },
};
// Looks are tuned per weather skin; `exposure` reproduces the v6 exposure values.
export const WEATHER_LOOK = {
  sunny: { exposure: 1.06, bloom: 0.24, threshold: 0.9, ao: 0.74, saturation: 1.07, contrast: 1.05, tint: [1.03, 1.0, 0.955], vignette: 0.16 },   // a warm, gathered daylight: the greens lean to yellow, the shadows stay soft
  rain:  { exposure: 1.05, bloom: 0.26, threshold: 0.85, ao: 0.70, saturation: 0.90, contrast: 1.03, tint: [0.97, 1.0, 1.03], vignette: 0.24 },
  snow:  { exposure: 1.05, bloom: 0.30, threshold: 0.95, ao: 0.50, saturation: 0.94, contrast: 1.02, tint: [0.985, 1.0, 1.03], vignette: 0.18 },
  night: { exposure: 1.30, bloom: 0.75, threshold: 0.62, ao: 0.55, saturation: 1.04, contrast: 1.06, tint: [0.97, 0.99, 1.05], vignette: 0.30 },
};

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const AO_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDepth;
uniform mat4 projectionMatrix_;
uniform mat4 inverseProjection;
uniform vec2 resolution;
uniform float radius;
varying vec2 vUv;
const int SAMPLES = 16;
// Rotate one basis per pixel. The 16 golden-angle directions are invariant.
const vec3 spiral[16] = vec3[16](
  ${Array.from({length:16},(_,i)=>{
    const h=(i+.5)/16, spread=Math.sqrt(1-h*h);
    return 'vec3('+[spread*Math.cos(i*2.399963),spread*Math.sin(i*2.399963),h].map(x=>x.toFixed(10)).join(',')+')';
  }).join(',')}
);

vec3 unprojectDepth(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 view = inverseProjection * clip;
  return view.xyz / view.w;
}
vec3 viewPosition(vec2 uv) { return unprojectDepth(uv, texture2D(tDepth, uv).x); }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  float depth = texture2D(tDepth, vUv).x;
  if (depth >= 0.9999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = unprojectDepth(vUv, depth);
  float fade = 1.0 - smoothstep(90.0, 150.0, -p.z);
  if (fade <= 0.0) { gl_FragColor = vec4(1.0); return; }


  vec2 px = 1.0 / resolution;
  // Normal from the nearer neighbour on each axis, which keeps silhouettes clean.
  vec3 r = viewPosition(vUv + vec2(px.x, 0.0)) - p, l = p - viewPosition(vUv - vec2(px.x, 0.0));
  vec3 u = viewPosition(vUv + vec2(0.0, px.y)) - p, d = p - viewPosition(vUv - vec2(0.0, px.y));
  vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(u.z) < abs(d.z) ? u : d;
  vec3 n = normalize(cross(dx, dy));
  float angle = hash(gl_FragCoord.xy) * 6.2831853;
  vec3 tangent = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 bitangent = cross(n, tangent);
  vec3 axisX = tangent*cos(angle)+bitangent*sin(angle);
  vec3 axisY = bitangent*cos(angle)-tangent*sin(angle);
  float occlusion = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i);
    vec3 localDir = spiral[i];
    float h = localDir.z;
    vec3 dir = axisX*localDir.x + axisY*localDir.y + n*h;
    // Two scales at once: every other sample reaches far (about 2 m), which darkens the ground where a wall, a car or a tree trunk meets it
    // and the corners where buildings stand close together; the rest stay short and pick out small creases.
    float reach = mod(fi, 2.0) < 0.5 ? radius : radius * 4.6;
    vec3 s = p + dir * reach * mix(0.25, 1.0, h * h + 0.1);
    vec4 clip = projectionMatrix_ * vec4(s, 1.0);
    vec2 suv = clip.xy / clip.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float zClip = texture2D(tDepth, suv).x * 2.0 - 1.0;
    float sceneZ = (inverseProjection[2].z*zClip+inverseProjection[3].z) /
                   (inverseProjection[2].w*zClip+inverseProjection[3].w);
    float range = smoothstep(0.0, 1.0, reach / max(abs(p.z - sceneZ), 1e-4));
    occlusion += step(s.z + 0.03, sceneZ) * range * (reach > radius ? 1.25 : 1.0);
  }
  float ao = 1.0 - occlusion / float(SAMPLES);
  gl_FragColor = vec4(vec3(mix(1.0, ao, fade)), 1.0);
}`;

const AO_BLUR_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tAO;
uniform sampler2D tDepth;
uniform vec2 resolution;
varying vec2 vUv;
void main() {
  float centre = texture2D(tDepth, vUv).x;
  float sum = 0.0, weight = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 uv = vUv + vec2(float(x), float(y)) / resolution;
    float w = 1.0 / (1.0 + 60000.0 * abs(texture2D(tDepth, uv).x - centre));
    sum += texture2D(tAO, uv).r * w; weight += w;
  }
  gl_FragColor = vec4(vec3(sum / weight), 1.0);
}`;

const BRIGHT_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tColor;
uniform float threshold;
varying vec2 vUv;
void main() {
  vec3 c = min(texture2D(tColor, vUv).rgb, vec3(24.0));
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = 0.25;
  float soft = clamp(luma - threshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  float gain = max(soft, luma - threshold) / max(luma, 1e-4);
  gl_FragColor = vec4(c * gain, 1.0);
}`;

const DOWN_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tColor;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb * 4.0;
  c += texture2D(tColor, vUv + texel * vec2(-1.0, -1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tColor, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;

const UP_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tBase;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv + texel * vec2(-1.0, 0.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, 0.0)).rgb;
  c += texture2D(tColor, vUv + texel * vec2(0.0, -1.0)).rgb + texture2D(tColor, vUv + texel * vec2(0.0, 1.0)).rgb;
  c = c * 2.0 + texture2D(tColor, vUv + texel * vec2(-1.0, -1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tColor, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 12.0 + texture2D(tBase, vUv).rgb, 1.0);
}`;

const FINAL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform sampler2D tAO;
uniform sampler2D tDepth;
uniform float air;
uniform vec3 skyElevation;
uniform vec3 airSun;
uniform float lowSun;
uniform float exposure, bloomStrength, aoStrength, saturation, contrast, vignette;
uniform vec3 tint;
// v8.18: depth of field, for the opening movie only (strength 0 everywhere else: one test and the plain texture read).
uniform float dofStrength, dofFocus, dofRange, camNear, camFar;
uniform vec2 dofTexel;
uniform vec2 sunScreen, toonTexel;
uniform float shaftStrength, toon, camNearT, camFarT, toonWidth, toonInk, toonPx;
float toonDepth(vec2 uv) { return camNearT * camFarT / (camFarT - texture2D(tDepth, uv).x * (camFarT - camNearT)); }
uniform vec3 shaftColor;
uniform sampler2D airShadow;
uniform mat4 viewToLight;
uniform vec2 raySlope;
uniform bool sunVolume;
// r180 PCF shadows store the nearest light-space depth as RGBA8.
float litColumn(vec3 ray, float endZ) {
  vec3 origin = viewToLight[3].xyz;
  vec3 delta = mat3(viewToLight) * ray;
  float span = min(92., endZ * length(ray));
  vec3 stride = delta * (span / (12. * length(ray)));
  vec3 p = origin + stride * .5;
  // Integrate transmittance from the eye. Far slices see less incident light.
  float transmission = exp(-span * (.032 / 12.));
  float sliceWeight = 1. - transmission;
  float lit = 0.;
  // A shadow crossing a slice covers only part of its length.
  float penumbra = max(.00032, .5 * abs(stride.z));
  for (int i = 0; i < 12; ++i) {
    vec3 edge = min(p, 1. - p);
    float inside = min(min(edge.x, edge.y), edge.z);
    float z = dot(texture2D(airShadow, clamp(p.xy, 0., 1.)),
      vec4(255./256., 255./65536., 255./16777216., 1./16777216.));
    // Fade to neutral haze at the moving shadow boundary.
    lit += sliceWeight * mix(.4, smoothstep(-penumbra,penumbra,z-p.z),smoothstep(0.,.065,inside));
    sliceWeight *= transmission;
    p += stride;
  }
  return lit;
}
varying vec2 vUv;

float viewDistance(vec2 uv) { float d = texture2D(tDepth, uv).x; return camNear * camFar / (camFar - d * (camFar - camNear)); }
float blurOf(float z) { return clamp((abs(z - dofFocus) - dofRange * 0.25) / dofRange, 0.0, 1.0); }
vec3 sceneColour(vec2 uv) {
  vec3 here = texture2D(tColor, uv).rgb;
  if (dofStrength <= 0.0) return here;
  float c = blurOf(viewDistance(uv));
  if (c < 0.02) return here;
  vec3 sum = here; float weight = 1.0;
  for (int i = 1; i <= 18; i++) {                       // a golden-angle disc; what is in focus hardly leaks into what is not
    float fi = float(i), r = sqrt(fi / 18.0) * c * dofStrength, a = fi * 2.39996323;
    vec2 at = uv + vec2(cos(a), sin(a)) * r * dofTexel;
    float w = 0.12 + 0.88 * clamp(blurOf(viewDistance(at)) / c, 0.0, 1.0);
    sum += texture2D(tColor, at).rgb * w; weight += w;
  }
  return sum / weight;
}

// Same ACES fit as THREE.ACESFilmicToneMapping, so the v6 brightness is preserved.
vec3 rrtOdt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 color) {
  const mat3 inputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 outputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= exposure / 0.6;
  return clamp(outputMat * rrtOdt(inputMat * color), 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  vec3 hdr = sceneColour(vUv);
  float ao = texture2D(tAO, vUv).r;
  hdr *= mix(1.0, ao, aoStrength);
  hdr += texture2D(tBloom, vUv).rgb * bloomStrength;
  float surfaceDepth = texture2D(tDepth, vUv).x;
  float eyeZ = camNear * camFar / (camFar - surfaceDepth * (camFar - camNear));
  if (shaftStrength > 0.0) {
    vec2 toSun = sunScreen - vUv; float lit = 0.0, distanceToSun = length(toSun);
    if (sunVolume) {
      // Angular separation remains stable when the viewport rotates or the lens changes.
      vec3 sunRay = normalize(vec3((sunScreen * 2. - 1.) * raySlope, -1.));
      vec3 eyeRay = normalize(vec3((vUv * 2. - 1.) * raySlope, -1.));
      float phase = smoothstep(.45, .995, dot(sunRay,eyeRay));
      if (phase > 0.) {
        vec3 ray = vec3((vUv * 2. - 1.) * raySlope, -1.);
        hdr += shaftColor * (.34 * phase * shaftStrength * litColumn(ray,eyeZ));
      }
    } else if (distanceToSun < 1.1) {
      for (int i = 1; i <= 24; i++) {
        float f = float(i) / 24.0; vec2 at = vUv + toSun * f * 0.92;
        float open = step(0.99999, texture2D(tDepth, clamp(at, 0.001, 0.999)).x);
        lit += open * (1.0 - smoothstep(0.0, 0.6, distanceToSun*(1.0-f*0.92))) * (1.0 - f * 0.7);
      }
      hdr += shaftColor * (lit / 24.0) * shaftStrength * (1.0 - smoothstep(0.2, 1.1, distanceToSun));
    }
  }
  // v6 drew the painted sky without tone mapping; keep its colours exactly.
  bool sky = surfaceDepth >= 0.99999;
  vec3 c = (sky ? clamp(hdr, 0.0, 1.0) : aces(hdr)) * tint;
  if (toon > 0.0) {                                       // anime look: flat colour steps, cool shadows, and ink lines
    float l0 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    if (!sky) {
      float stepped = (floor(l0 * 5.0) + smoothstep(0.35, 0.65, fract(l0 * 5.0))) / 5.0; c *= mix(1.0, max(stepped, l0 * 0.75) / max(l0, 0.02), 0.6 * toon);
      c = mix(c, c * vec3(0.84, 0.92, 1.18), (1.0 - smoothstep(0.16, 0.5, l0)) * 0.5 * toon);       // shadows lean blue-violet, as in painted backgrounds
    }
    c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.0 + 0.22 * toon);
    // Lines come from the depth buffer alone. Silhouettes: a jump in depth (drawn on the nearer side only, so they stay thin).
    // Creases (wall corners, eaves, roof ridges): 1/depth is linear across a flat face, so its second difference is zero on a face and non-zero at a fold.
    float dC = toonDepth(vUv), jump = 0.0, back = 0.0;
    float leaf = 1.0 - smoothstep(0.3, 0.9, texture2D(tColor, vUv).a), leafAll = leaf;      // foliage is marked in alpha: draw its outer shape, not every leaf
    float w = toonWidth * mix(1.0, 0.55, smoothstep(40.0, 220.0, dC));          // thinner far away, so distant roofs do not clot
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      float dN = toonDepth(vUv + vec2(cos(a), sin(a)) * toonTexel * w);
      jump = max(jump, (dN - dC) / dC); back = max(back, (dC - dN) / dN);
      if (i == 0 || i == 2 || i == 4 || i == 6) leafAll = min(leafAll, 1.0 - smoothstep(0.3, 0.9, texture2D(tColor, vUv + vec2(cos(a), sin(a)) * toonTexel * w * 2.0).a));
    }
    float wi = max(0.75, w * 0.45);                                             // a fold is found on both sides of the edge, so use a shorter reach to keep the line as thin as a silhouette
    vec2 ox = vec2(toonTexel.x * wi, 0.0), oy = vec2(0.0, toonTexel.y * wi);
    float fold = max(abs(1.0 / toonDepth(vUv + ox) + 1.0 / toonDepth(vUv - ox) - 2.0 / dC), abs(1.0 / toonDepth(vUv + oy) + 1.0 / toonDepth(vUv - oy) - 2.0 / dC)) * dC / (wi * toonPx);
    float outer = smoothstep(0.05, 0.14, jump);
    float inner = smoothstep(0.7, 1.3, fold) * (1.0 - step(0.03, max(jump, back))) * (1.0 - smoothstep(45.0, 140.0, dC));
    float ink = max(outer * (1.0 - 0.8 * leafAll), inner * 0.8 * (1.0 - 0.92 * leaf)) * (1.0 - smoothstep(150.0, 480.0, dC));
    if (!sky) c = mix(c, c * vec3(0.16, 0.14, 0.2), ink * toonInk * toon);
  }
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(luma), c, saturation);
  c = max((c - 0.5) * contrast + 0.5, c * 0.45);   // contrast, with a floor: the plain formula sent every dark colour in shade below zero, so dark things in shadow (a manhole, a tree trunk, a charcoal wall) came out as flat black shapes
  if (air > 0.0 && !sky) {
    // Keep the foreground clear and separate successive blocks with distance.
    // Use the actual optical path, including rays near the screen edges.
    vec2 slope = (vUv*2.-1.)*raySlope;
    float rayLength = length(vec3(slope,1.));
    float distanceM = max(0.0, eyeZ*rayLength - 14.0);
    float depthBand = smoothstep(18.,116.,distanceM);
    float haze = (.22+.22*depthBand) * (1.0 - exp(-air * distanceM));
    float horizon = 1.-smoothstep(.05,.53,abs(dot(skyElevation,vec3(vUv*2.-1.,1.)))/rayLength);
    vec3 airLight=mix(vec3(.59,.725,.89),vec3(.745,.815,.88),horizon);
    // Broad forward scattering stays aligned with the sun off screen.
    // Keep optical depth unchanged and leave nearby and night colours alone.
    if(lowSun>0.){
      float cosine=clamp(dot(airSun,vec3(slope,-1.))/rayLength,-1.,1.);
      float forwardGlow=smoothstep(.12,.99,cosine);
      vec3 horizonTint=mix(vec3(-.04,.005,.038),vec3(.32,.024,-.29),forwardGlow);
      airLight+=horizonTint*(lowSun*horizon*depthBand);
    }
    c = mix(c,airLight,haze);
  }
  vec2 q = vUv - 0.5;
  c *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(q, q) * 2.0);
  c = toSRGB(clamp(c, 0.0, 1.0));
  c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;   // removes banding in sky and fog gradients
  gl_FragColor = vec4(c, 1.0);
}`;

function pass(fragmentShader, uniforms) {
  return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

export function createPostPipeline(renderer) {
  let focus = null;
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  const quadScene = new T.Scene(); quadScene.add(quad);
  const quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // This private fullscreen pass never moves. Freeze after the first update.
  quadScene.updateMatrixWorld(true);
  quadCamera.updateMatrixWorld(true);
  quadScene.matrixWorldAutoUpdate = quadCamera.matrixWorldAutoUpdate = false;
  const size = new T.Vector2();
  const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;

  const ao = pass(AO_FRAG, { tDepth: { value: null }, projectionMatrix_: { value: new T.Matrix4() }, inverseProjection: { value: new T.Matrix4() }, resolution: { value: new T.Vector2() }, radius: { value: 0.45 } });
  const aoBlur = pass(AO_BLUR_FRAG, { tAO: { value: null }, tDepth: { value: null }, resolution: { value: new T.Vector2() } });
  const bright = pass(BRIGHT_FRAG, { tColor: { value: null }, threshold: { value: 0.9 } });
  const down = pass(DOWN_FRAG, { tColor: { value: null }, texel: { value: new T.Vector2() } });
  const up = pass(UP_FRAG, { tColor: { value: null }, tBase: { value: null }, texel: { value: new T.Vector2() } });
  const final = pass(FINAL_FRAG, {
    airShadow:{value:null}, viewToLight:{value:new T.Matrix4()}, raySlope:{value:new T.Vector2()}, sunVolume:{value:false},
    skyElevation:{value:new T.Vector3()}, airSun:{value:new T.Vector3()}, lowSun:{value:0}, air: { value: 0 }, toon: { value: 0 }, toonTexel: { value: new T.Vector2() }, toonWidth: { value: 1.6 }, toonInk: { value: 0.85 }, toonPx: { value: 0.001 }, camNearT: { value: 0.2 }, camFarT: { value: 6000 }, sunScreen: { value: new T.Vector2(0.5, 0.5) }, shaftStrength: { value: 0 }, shaftColor: { value: new T.Vector3(1, 0.8, 0.55) }, dofStrength: { value: 0 }, dofFocus: { value: 10 }, dofRange: { value: 5 }, camNear: { value: .1 }, camFar: { value: 350 }, dofTexel: { value: new T.Vector2() },
    tColor: { value: null }, tBloom: { value: black }, tAO: { value: white }, tDepth: { value: null },
    exposure: { value: 1.05 }, bloomStrength: { value: 0.2 }, aoStrength: { value: 0.6 },
    saturation: { value: 1 }, contrast: { value: 1 }, vignette: { value: 0.15 }, tint: { value: new T.Vector3(1, 1, 1) },
  });

  let settings = { post: false, ao: false, bloom: false, msaa: 0 };
  let base = WEATHER_LOOK.sunny, look = base;
  let outline = 0.6;
  let sceneTarget = null, aoTarget = null, aoBlurTarget = null, downTargets = [], upTargets = [];
  const BLOOM_LEVELS = 5;

  function target(w, h, options = {}) {
    return new T.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: T.HalfFloatType, depthBuffer: false, magFilter: T.LinearFilter, minFilter: T.LinearFilter, ...options });
  }
  function disposeTargets() {
    for (const t of [sceneTarget, aoTarget, aoBlurTarget, ...downTargets, ...upTargets]) { t?.depthTexture?.dispose(); t?.dispose(); }
    sceneTarget = aoTarget = aoBlurTarget = null; downTargets = []; upTargets = [];
  }
  function build() {
    disposeTargets();
    if (!settings.post) return;
    renderer.getDrawingBufferSize(size);
    const w = size.x, h = size.y;
    const depthTexture = new T.DepthTexture(w, h); depthTexture.type = T.UnsignedIntType;
    sceneTarget = target(w, h, { depthBuffer: true, depthTexture, samples: settings.msaa });
    if (settings.ao) {
      const aw = Math.ceil(w / 2), ah = Math.ceil(h / 2);
      // Both AO consumers sample only red. Keep the same UNORM8 precision.
      aoTarget = target(aw, ah, { type: T.UnsignedByteType, format: T.RedFormat });
      aoBlurTarget = target(aw, ah, { type: T.UnsignedByteType, format: T.RedFormat });
    }
    if (settings.bloom) {
      let bw = Math.ceil(w / 2), bh = Math.ceil(h / 2);
      for (let i = 0; i < BLOOM_LEVELS; i++) {
        downTargets.push(target(bw, bh));
        if (i < BLOOM_LEVELS - 1) upTargets.push(target(bw, bh));
        bw = Math.max(1, Math.ceil(bw / 2)); bh = Math.max(1, Math.ceil(bh / 2));
      }
    }
  }
  function draw(material, renderTarget) {
    quad.material = material;
    renderer.setRenderTarget(renderTarget);
    renderer.render(quadScene, quadCamera);
  }

  return {
    get active() { return settings.post; },
    configure(next) { settings = { ...settings, ...next }; build(); },
    setWeather(weather, finish) { base = { ...(WEATHER_LOOK[weather] || WEATHER_LOOK.sunny), ...(FINISH_LOOK[finish]?.[weather] || {}) }; },
    /** v8.18: depth of field. {distance, range, strength}: what is `distance` metres from the camera is sharp, and things blur over `range` metres either side, up to `strength` pixels (at 1080 lines). null turns it off. */
    setToon(amount) { final.uniforms.toon.value = amount; },
    // Outline strength 0..1: sets both how dark and how wide the ink lines are (width is in CSS pixels, so it looks the same on high-density screens).
    setOutline(amount) { outline = Math.max(0, Math.min(1, amount)); },
    setShafts(x, y, strength, color, direction) {
      const u=final.uniforms;
      u.lowSun.value=direction ? T.MathUtils.smoothstep(direction.y,0,.1)*(1-T.MathUtils.smoothstep(direction.y,.16,.54)) : 0;
      if(direction)u.airSun.value.copy(direction);
      final.uniforms.sunScreen.value.set(x, y); final.uniforms.shaftStrength.value = strength; if (color) final.uniforms.shaftColor.value.set(color.r, color.g, color.b); },
    setFocus(f) { focus = f && f.strength > 0 ? { distance: f.distance, range: Math.max(.05, f.range), strength: f.strength } : null; },
    resize() { build(); },
    /**
     * Build every shader the scene will need now, instead of the first time each thing comes into view (which is what
     * made the picture hitch while walking about). Must be done against the same target the scene is drawn into, or the
     * programs made would be the wrong variants.
     */
    precompile(scene, camera) {
      try { renderer.setRenderTarget(settings.post && sceneTarget ? sceneTarget : null); const done = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); return done.catch(() => {}); }
      catch { renderer.setRenderTarget(null); return Promise.resolve(); }
    },
    render(scene, camera, afterScene, sun) {
      look = globalThis.hakoniwaLook?.grade ? { ...base, ...globalThis.hakoniwaLook.grade } : base;   // (hakoniwaLook: tuning from the console)
      if (!settings.post || !sceneTarget) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      const shadowUpdate = renderer.shadowMap.autoUpdate;
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      afterScene?.();
      renderer.shadowMap.autoUpdate = false; // the fullscreen passes must not redraw shadow maps

      let aoTexture = white;
      if (settings.ao) {
        ao.uniforms.tDepth.value = sceneTarget.depthTexture;
        ao.uniforms.projectionMatrix_.value.copy(camera.projectionMatrix);
        ao.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
        ao.uniforms.resolution.value.set(aoTarget.width, aoTarget.height);
        draw(ao, aoTarget);
        aoBlur.uniforms.tAO.value = aoTarget.texture;
        aoBlur.uniforms.tDepth.value = sceneTarget.depthTexture;
        aoBlur.uniforms.resolution.value.set(aoTarget.width, aoTarget.height);
        draw(aoBlur, aoBlurTarget);
        aoTexture = aoBlurTarget.texture;
      }

      let bloomTexture = black;
      if (settings.bloom) {
        bright.uniforms.tColor.value = sceneTarget.texture;
        bright.uniforms.threshold.value = look.threshold;
        draw(bright, downTargets[0]);
        for (let i = 1; i < BLOOM_LEVELS; i++) {
          down.uniforms.tColor.value = downTargets[i - 1].texture;
          down.uniforms.texel.value.set(1 / downTargets[i - 1].width, 1 / downTargets[i - 1].height);
          draw(down, downTargets[i]);
        }
        let source = downTargets[BLOOM_LEVELS - 1];
        for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
          up.uniforms.tColor.value = source.texture;
          up.uniforms.tBase.value = downTargets[i].texture;
          up.uniforms.texel.value.set(1 / source.width, 1 / source.height);
          draw(up, upTargets[i]);
          source = upTargets[i];
        }
        bloomTexture = source.texture;
      }

      const u = final.uniforms; u.air.value = look.air || 0;
      const eye=camera.matrixWorld.elements, lens=camera.projectionMatrix.elements;
      // Read only the shadow produced by this main render, never the mirror pass.
      u.camNear.value=camera.near; u.camFar.value=camera.far;
      const shadow=sun?.shadow, map=shadow?.map;
      const useVolume=!!(u.air.value>0 && u.shaftStrength.value>0 && !u.toon.value &&
        camera.isPerspectiveCamera && renderer.shadowMap.enabled && sun?.castShadow &&
        T.REVISION==='180' && renderer.shadowMap.type===T.PCFSoftShadowMap &&
        map?.texture && !map.depthTexture && !renderer.capabilities.reverseDepthBuffer);
      u.sunVolume.value=useVolume;
      u.airShadow.value=useVolume?map.texture:null;
      if(useVolume){
        u.viewToLight.value.multiplyMatrices(shadow.matrix,camera.matrixWorld);
      }
      u.raySlope.value.set(1/lens[0],1/lens[5]);
      if(u.lowSun.value>0)u.airSun.value.transformDirection(camera.matrixWorldInverse);
      u.skyElevation.value.set(eye[1]/lens[0],eye[5]/lens[5],-eye[9]);
      u.tColor.value = sceneTarget.texture; u.tDepth.value = sceneTarget.depthTexture; u.tBloom.value = bloomTexture; u.tAO.value = aoTexture;
      u.exposure.value = look.exposure; u.bloomStrength.value = settings.bloom ? look.bloom / BLOOM_LEVELS * 2.2 : 0;
      u.aoStrength.value = settings.ao ? look.ao : 0;
      u.saturation.value = look.saturation; u.contrast.value = look.contrast; u.vignette.value = look.vignette;
      u.tint.value.fromArray(look.tint);
      if (u.toon.value > 0) {
        u.toonTexel.value.set(1 / sceneTarget.width, 1 / sceneTarget.height); u.toonWidth.value = (0.8 + 1.5 * outline) * Math.max(1, sceneTarget.height / Math.max(1, renderer.domElement.clientHeight || sceneTarget.height)); u.toonInk.value = Math.min(1, outline * 1.45); u.toonPx.value = 2 * Math.tan((camera.fov || 50) * Math.PI / 360) / sceneTarget.height; u.camNearT.value = camera.near; u.camFarT.value = camera.far;
      }
      u.dofStrength.value = focus ? focus.strength * sceneTarget.height / 1080 : 0; if (focus) { u.dofFocus.value = focus.distance; u.dofRange.value = focus.range; u.camNear.value = camera.near; u.camFar.value = camera.far; u.dofTexel.value.set(1 / sceneTarget.width, 1 / sceneTarget.height); }
      draw(final, null);
      renderer.shadowMap.autoUpdate = shadowUpdate;
    },
    dispose() { disposeTargets(); for (const m of [ao, aoBlur, bright, down, up, final]) m.dispose(); quad.geometry.dispose(); white.dispose(); black.dispose(); },
  };
}

/**
 * Keeps the sun's shadow map locked to whole texels as it follows the hero.
 * Without this every shadow edge in the scene crawls while the player walks.
 */
export function stabiliseSunShadow(sun) {
  const camera = sun.shadow.camera;
  const texel = (camera.right - camera.left) / sun.shadow.mapSize.x;
  const direction = new T.Vector3().subVectors(sun.position, sun.target.position).normalize();
  const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), direction).normalize();
  const upAxis = new T.Vector3().crossVectors(direction, right);
  const t = sun.target.position;
  const shift = new T.Vector3()
    .addScaledVector(right, Math.round(t.dot(right) / texel) * texel - t.dot(right))
    .addScaledVector(upAxis, Math.round(t.dot(upAxis) / texel) * texel - t.dot(upAxis));
  sun.target.position.add(shift);
  sun.position.add(shift);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}
