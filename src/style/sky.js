// Ported from the renderer of TakaBounce Campus 3D (v8).
import * as T from 'three';
import { Vector2 } from 'three';
import { stableHash2, stableHash3 } from './stable-hash.mjs';

// Wind, used for cloud drift (time: seconds elapsed, run: distance the wind has travelled). play.js advances it every frame.
export const WIND = { time: { value: 0 }, run: { value: 0 } };
export function advanceWind(dt, strength = 0.5) { WIND.time.value += dt; WIND.run.value += dt * (CLOUDS.calm + CLOUDS.gust * strength); }

// v8.30: the clouds, as one thing in two places — in the sky (sky-dome.js) and as their shadows passing over the ground
// (ground-realism.js). Both read the same field with the same drift, so a shadow crosses the square as its cloud crosses
// the sky. Before this the sunny sky had few clouds (a third of the field showed at all, and most of that thinly) and they
// took minutes to move their own width; nothing of them reached the ground.
//
// The field is a flat layer overhead, drifting downwind (WIND.direction). Numbers here; the GLSL below is shared text.
export const CLOUDS = {
  scale: 1.15,          // sky: field units per unit of (direction.xz / height of the direction)
  height: 90,           // metres the layer is taken to be above the ground, for where its shadow falls and how big it is. Low, for a miniature: at a real cloud's height (tried: 260) one shadow is wider than the whole campus, and all that showed was the light going in and out; at this, a shadow is 40–90 m across and can be seen to cross the square
  speed: 0.028,         // field units for each unit the air has run — overhead a cloud moves about a degree a second
  calm: 0.55, gust: 0.6,   // the air runs at (calm + gust × the breeze's strength) a second, added up in WIND.run: it never stands still, and a gust hurries the clouds without making them jump
  cover: { sunny: 0.56, rain: 0.78, snow: 0.82, night: 0.52 },   // how readily the field turns to cloud. Sunny and night were 0.36, at which almost none of it did (measured: 2%); now a quarter of a sunny sky is thick cloud, half has some
  high: { sunny: 0.34, rain: 0, snow: 0, night: 0.12 },         // a thin high layer above, moving slower and another way
  shade: { sunny: 0.34, rain: 0, snow: 0, night: 0 },           // how much of the sun a cloud takes from the ground under it
};
/** How fast the shadows cross the ground (m/s) for a breeze of this strength. */
export const shadowSpeed = (strength = 0.5) => CLOUDS.speed * (CLOUDS.calm + CLOUDS.gust * strength) * CLOUDS.height / CLOUDS.scale * Math.hypot(0.84, 0.54);
const f = n => Number(n).toFixed(4);
/** Shared GLSL: cfBody(p) the cloud bodies, cfDrift(run) how far the field has drifted (run: WIND.run), cfDensity(body, detail, cover). */
export const CLOUD_GLSL = /* glsl */`
${stableHash2('cfHash')}
float cfNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cfHash(i), cfHash(i + vec2(1, 0)), f.x), mix(cfHash(i + vec2(0, 1)), cfHash(i + vec2(1, 1)), f.x), f.y); }
float cfBody(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * cfNoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
vec2 cfDrift(float run) { return vec2(0.84, 0.54) * run * ${f(CLOUDS.speed)}; }
float cfDensity(float body, float detail, float cover) { return smoothstep(1.0 - cover, 1.0 - cover + 0.20, body * 0.8 + detail * 0.2); }   // (a short ramp: heaped clouds with edges, not a haze)
/* the cloud over a point of the ground, along the line to the sun: 0 clear … 1 under thick cloud */
float cfOver(vec2 worldXZ, vec2 sunSlope, float cover, float run) {
  vec2 p = (worldXZ + sunSlope * ${f(CLOUDS.height)}) / ${f(CLOUDS.height)} * ${f(CLOUDS.scale)} - cfDrift(run);
  return cfDensity(cfBody(p * 0.9), 0.47, cover);
}`;
/** One set of uniforms for whoever draws with the field; createSkyDome fills them in for the course. */
export const CLOUD_UNIFORMS = { sun: { value: new Vector2() }, cover: { value: CLOUDS.cover.sunny }, shade: { value: 0 } };
/** Set the field for a course: its weather, and where the sun stands (a direction towards it). */
export function setClouds(weather, sunDirection) {
  const n = Math.hypot(sunDirection?.x ?? 0, sunDirection?.y ?? 1, sunDirection?.z ?? 0) || 1, y = Math.max(0.25, (sunDirection?.y ?? 1) / n);   // (a low sun does not throw the shadow further than four times the layer's height)
  CLOUD_UNIFORMS.sun.value.set((sunDirection?.x ?? 0) / n / y, (sunDirection?.z ?? 0) / n / y);   // how far towards the sun the layer is met, per metre of height
  CLOUD_UNIFORMS.cover.value = CLOUDS.cover[weather] ?? CLOUDS.cover.sunny; CLOUD_UNIFORMS.shade.value = CLOUDS.shade[weather] ?? 0;
  return CLOUD_UNIFORMS;
}

// v7: a real sky. v6 painted the sky on a flat backdrop that stayed still when the
// camera turned; this dome surrounds the world, its clouds drift on the breeze,
// and its colours also light the scene (environment map), so shaded walls pick up
// sky blue and windows have something to reflect. Palette per weather is the v6 one.

const SKY = {
  sunny: { top: '#3f97ea', horizon: '#cfeaf5', ground: '#8f9c80', cloud: '#ffffff', cover: 0.36, sun: [1.0, 0.93, 0.78], sunPower: 0.5, stars: 0 },
  rain:  { top: '#7c95a8', horizon: '#c0d0d4', ground: '#7d8a80', cloud: '#e6edf0', cover: 0.78, sun: [0.9, 0.92, 0.95], sunPower: 0.15, stars: 0 },
  snow:  { top: '#8a959f', horizon: '#c9d1d6', ground: '#b9c2c6', cloud: '#f3f6f8', cover: 0.82, sun: [0.95, 0.96, 1.0], sunPower: 0.12, stars: 0 },
  night: { top: '#0b1830', horizon: '#2b4064', ground: '#1c2a3a', cloud: '#7089a8', cover: 0.36, sun: [0.75, 0.83, 1.0], sunPower: 0.55, stars: 1 },
};

const VERTEX = /* glsl */`
varying vec3 vDirection;
void main() {
  vDirection = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w;            // always behind everything
}`;

const FRAGMENT = /* glsl */`
precision highp float;
varying vec3 vDirection;
uniform float clearAir, naturalSky;
uniform vec3 moonDirection;
uniform float moonRadius, moonFraction;
uniform vec3 topColor, horizonColor, groundColor, cloudColor, sunColor, sunDirection;
uniform float cover, sunPower, stars, time, cloudRun, highCloud, duskScatter;
${CLOUD_GLSL}
${stableHash2('hash')}
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
void main() {
  vec3 d = normalize(vDirection);
  float h = max(d.y, 0.0);
  vec3 color = mix(horizonColor, topColor, pow(h, 0.38));
  // A shallow haze layer at street level, saturated blue above the roofs.
  float clarity = clearAir * (1.0-exp(-6.0*h));
  color = mix(color, mix(vec3(.044,.369,.842),vec3(.014,.156,.565),sqrt(h)), clarity);
  color = mix(color, groundColor, 1.0-smoothstep(-0.12, 0.0, d.y));
  // Use direction differences for small celestial discs. acos(dot) loses
  // precision at the centre, especially on mobile GPUs.
  float pixelAngle=clamp(length(fwidth(d))*.56,.00015,.009);
  float solarDisc=1.-smoothstep(.00465-pixelAngle,.00465+pixelAngle,length(d-sunDirection));
  color+=sunColor*sunPower*solarDisc*9.*smoothstep(-.001,.018,sunDirection.y);
  // The sun: its disc and the glow around it.
  float s = max(dot(d, normalize(sunDirection)), 0.0);
  if(duskScatter>0.){
    float low=duskScatter*(1.-smoothstep(.18,.74,sunDirection.y));
    float haze=exp(-max(d.y,0.)*3.6)*smoothstep(-.08,.04,d.y);
    color=mix(color,vec3(.079,.176,.365),low*.47*(1.-s*s));
    color+=sunColor*vec3(.68,.29,.09)*haze*pow(s,5.)*low;
  }
  // The anti-solar sky is cooler than the low western horizon.
  float twilight=naturalSky*duskScatter*(1.-smoothstep(.12,.62,sunDirection.y));
  if(twilight>.0){
    float toward=smoothstep(-.8,1.,dot(normalize(vec3(d.x,.001,d.z)),normalize(vec3(sunDirection.x,.001,sunDirection.z))));
    vec3 upper=mix(vec3(.028,.084,.232),vec3(.087,.133,.336),toward);
    vec3 belt=mix(vec3(.28,.185,.285),vec3(.86,.31,.25),toward);
    vec3 lower=mix(vec3(.54,.405,.475),vec3(1.78,.69,.27),toward);
    vec3 gradient=mix(mix(lower,belt,smoothstep(.0,.17,h)),upper,smoothstep(.08,.49,h));
    color=mix(color,gradient+vec3(1.3,.55,.21)*pow(s,22.),twilight*.83*smoothstep(-.035,.04,d.y));
  }
  if (stars <= 0.0) color += sunColor * sunPower * (pow(s, 900.0) * 1.6 + pow(s, 24.0) * 0.16 + pow(s, 4.0) * 0.06);
  else if (d.y > 0.0) {
    // v8.42: the night sky. v7 had a scatter of stars and, for a moon, the sun's small glare. Now: the Milky Way as a pale
    // band of dust and small stars across the sky; a real moon — a disc with its seas and a soft limb, a glow about it and a
    // faint ring further out; and now and then a shooting star. (A picture-book night: the moon is larger than life.)
    vec2 g = d.xz / (d.y + 0.35), up = vec2(smoothstep(0.02, 0.3, d.y));
    vec2 cell = floor(g * 90.0);
    float star = step(0.985, hash(cell)) * smoothstep(0.35, 0.0, length(fract(g * 90.0) - 0.5));
    color += vec3(0.9, 0.95, 1.0) * star * (0.6 + 0.4 * sin(time * 2.0 + hash(cell + 3.0) * 40.0)) * up.x * stars;
    float band = exp(-pow(dot(d, normalize(vec3(0.45, 0.35, -0.82))) * 3.2, 2.0)), dust = cfBody(g * 2.2 + 7.0);
    color += vec3(0.50, 0.58, 0.85) * band * (0.04 + 0.11 * dust * dust * 2.0) * up.x * stars;
    vec2 fine = floor(g * 210.0); float small = step(0.994 - band * 0.035, hash(fine + 17.0)) * smoothstep(0.4, 0.0, length(fract(g * 210.0) - 0.5));
    color += vec3(0.82, 0.88, 1.0) * small * (0.35 + 0.25 * sin(time * 3.1 + hash(fine) * 50.0)) * up.x * stars;
    { float every = 13.0, slot = floor(time / every), u = fract(time / every) * every / 0.95;                 // a shooting star: in about six of every ten 13-second spells, for under a second
      if (stars>.28 && u < 1.0 && hash(vec2(slot, 7.3)) < 0.6) {
        vec2 from = (vec2(hash(vec2(slot, 1.1)), hash(vec2(slot, 2.2))) - 0.5) * vec2(3.4, 3.0);
        float heading = mix(-2.6, -0.55, hash(vec2(slot, 3.3))); vec2 v = vec2(cos(heading), sin(heading));
        vec2 rel = g - (from + v * 0.85 * u); float along = dot(rel, -v), across = length(rel + v * along), tail = 0.32 * sin(u * 3.1416);
        float streak = exp(-across * across * 32000.0) * (1.0 - smoothstep(0.0, max(tail, 0.001), along)) * step(0.0, along);
        color += vec3(0.92, 0.96, 1.0) * streak * sin(u * 3.1416) * 1.3 * up.x * stars; } }
    if (moonRadius<=0.) {
    vec3 m = normalize(sunDirection); float away = acos(clamp(dot(d, m), -1.0, 1.0)), size = 0.038;   // (v8.44: smaller — it was too big to be believed)            // the moon
    vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), m)), my = cross(m, mx); vec2 q = vec2(dot(d, mx), dot(d, my)) / size;
    float disc = 1.0 - smoothstep(0.93, 1.0, length(q)) , limb = sqrt(max(0.0, 1.0 - dot(q, q))), seas = smoothstep(0.42, 0.62, cfBody(q * 1.5 + 3.0));
    color += vec3(0.62, 0.72, 1.0) * (exp(-away * away / 0.013) * 0.15 + exp(-pow((away - 0.40) / 0.045, 2.0)) * 0.010) * (1.0 - disc);
    color = mix(color, vec3(1.0, 0.96, 0.86) * (0.62 + 0.20 * limb) * (1.0 - 0.34 * seas), disc * step(away, 1.0));
    }
  }
  if(moonRadius>0. && d.y>0. && moonDirection.y>0.0){
    float away=length(d-moonDirection);
    float horizon=smoothstep(0.,.09,moonDirection.y);
    if(stars>0.)color+=vec3(.53,.65,.96)*.058*exp(-away*away*1190.)*moonFraction*horizon;
    if(away<moonRadius+pixelAngle) {
      vec3 pole=abs(moonDirection.y)<.99?vec3(0,1,0):vec3(1,0,0);
      vec3 right=normalize(cross(pole,moonDirection)),up=cross(moonDirection,right);
      vec2 uv=vec2(dot(d,right),dot(d,up))/moonRadius;
      float z=sqrt(max(0.,1.-dot(uv,uv)));
      vec3 n=normalize(uv.x*right+uv.y*up-z*moonDirection);
      float phase=smoothstep(-.04,.08,dot(n,sunDirection));
      float alpha=1.-smoothstep(moonRadius-pixelAngle,moonRadius+pixelAngle,away);
      float albedo=1.-.22*smoothstep(.37,.65,cfBody(uv*1.5+3.));
      vec3 light=vec3(1.24,1.17,1.08)*albedo*(.78+.22*z);
      if(stars>0.)color=mix(color,mix(.72*color,light,phase),alpha*horizon);
      else color+=.27*light*phase*alpha*horizon;
    }
  }
  // Clouds live on a flat layer overhead and slide downwind (cloud-field.mjs: the same field throws their shadows on the ground).
  if (d.y > 0.015) {
    vec2 drift = cfDrift(cloudRun), base = d.xz / (d.y + 0.13) * ${CLOUDS.scale.toFixed(3)};
    float fade = smoothstep(0.015, 0.16, d.y);
    // v8.30: a thin high layer far above, slower and on another heading: the two slide past each other, which is what shows that they move
    if (highCloud > 0.0) { vec2 h = base * 0.42 - vec2(drift.y, -drift.x) * 0.35 - drift * 0.25 + 40.0;
      float wisp = smoothstep(0.50, 0.86, cfBody(h * vec2(1.0, 2.6)) * 0.75 + cfBody(h * 3.3 + 9.0) * 0.25);
      color = mix(color, mix(cloudColor, color, 0.25), wisp * highCloud * fade); }
    vec2 p = base - drift;
    float body = cfBody(p * 0.9), detail = fbm(p * 3.1 + 5.0);
    float density = cfDensity(body, detail, cover);
    float shade = mix(1.0, 0.70, smoothstep(0.42, 0.92, cfBody(p * 0.9 + vec2(0.07, 0.1))) * cover);   // darker bellies under thick cloud
    float rim = smoothstep(0.0, 0.5, density) * (1.0 - smoothstep(0.5, 1.0, density));                   // the bright edge of a cloud against the sun
    vec3 lit = cloudColor * shade + sunColor * sunPower * (pow(s, 6.0) * 0.25 + rim * pow(s, 3.0) * 0.18);
    lit*=mix(vec3(1.),mix(vec3(.56,.49,.55),vec3(1.36,.84,.52),rim*pow(s,2.)*.87+.31*s),duskScatter);
    if(naturalSky>.5){
      // Estimate the illuminated side of each cloud from the optical depth
      // toward the sun. The high layer keeps its independent wind speed.
      float edgeNoise=cfNoise(p*17.7+detail);
      float mass=body*.72+detail*.24+edgeNoise*.04;
      float thick=smoothstep(.966-cover,1.195-cover,mass);
      float ahead=cfBody(p*.9+sunDirection.xz*.18);
      float facing=smoothstep(-.087,.137,body-ahead);
      float edge=4.*thick*(1.-thick);
      vec3 underside=mix(cloudColor*vec3(.46,.54,.67),vec3(.155,.105,.174),twilight);
      vec3 cap=mix(cloudColor*1.14,vec3(1.24,.445,.26),twilight);
      float silver=pow(s,6.)*(.19+.83*edge);
      vec3 bank=mix(underside,cap,clamp(facing*.67+.23*detail+edge*.17,0.,1.));
      bank+=silver*sunColor*(.44+twilight);
      bank+=edge*twilight*vec3(.41,.143,.047)*(.26+.74*s);
      if(stars<=0.) lit=mix(lit,bank,.81);
      else lit*=.52+.57*facing+.19*edge;
      density=mix(density,thick,.94);
    }
    color = mix(color, lit, density * fade * 0.94);
  }
  gl_FragColor = vec4(color, 1.0);
}`;

function uniformsFor(weather, sunDirection, tint) {
  let s = SKY[weather] || SKY.sunny; const c = hex => new T.Color(hex);
  if (weather === 'night' && tint?.urban) {
    const amount=tint.urban;
    s={...s,stars:1-.986*amount,horizon:c(s.horizon).lerp(c('#625253'),amount*.63),top:c(s.top).lerp(c('#191d2c'),amount)};
  }
  const twilightWeight=tint?.solar ? 1-T.MathUtils.smoothstep(tint.solar.altitude,3,12) : tint?.sunPower ? 1 : 0;
  if (weather === 'sunny' && tint) s = { ...s, top: tint.top ?? s.top, horizon: tint.horizon ?? s.horizon, ground: tint.ground ?? s.ground, cloud: tint.cloud ?? s.cloud, sunPower: tint.solar ? T.MathUtils.lerp(s.sunPower,.9,twilightWeight) : tint.sunPower ?? s.sunPower, sun: s.sun.map((v,i)=>T.MathUtils.lerp(v,[1.0,.72,.45][i],twilightWeight)) };
  if(weather==='sunny' && tint?.clearDay && tint.cover<.52){
    s={...s,top:c(s.top).lerp(c('#366eac'),1-twilightWeight),horizon:c(s.horizon).lerp(c('#e6eff5'),1-twilightWeight)};
  }
  return {
    moonDirection:{value:new T.Vector3(...(tint?.moon?.direction || [0,-1,0]))},
    moonRadius:{value:tint?.moon?.radius || 0},moonFraction:{value:tint?.moon?.fraction || 0},
    naturalSky:{value:tint?.natural ? 1 : 0},
    duskScatter:{value:weather==='sunny' && tint?.clearDay ? twilightWeight : 0},
    clearAir: { value: weather === 'sunny' && tint?.clearDay && tint.cover < .52 ? .92*(1-twilightWeight) : 0 },
    topColor: { value: c(s.top) }, horizonColor: { value: c(s.horizon) }, groundColor: { value: c(s.ground) }, cloudColor: { value: c(s.cloud) },
    sunColor: { value: new T.Color().fromArray(s.sun) }, sunDirection: { value: sunDirection.clone().normalize() },
    cover: { value: tint?.cover ?? CLOUDS.cover[weather] ?? s.cover }, sunPower: { value: tint?.solar && !tint.solar.aboveHorizon ? 0 : s.sunPower }, stars: { value: s.stars }, time: WIND.time, cloudRun: WIND.run, highCloud: { value: tint?.high ?? CLOUDS.high[weather] ?? 0 },
  };
}

/** @returns {{mesh, environment, intensity, update(camera), dispose()}} */
export function createSkyDome(renderer, weather, sunDirection = new T.Vector3(-24, 31, 24), tint = null) {
  setClouds(weather, sunDirection);                                             // the shadows on the ground go by the same field (ground-realism.js)
  const material = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: uniformsFor(weather, sunDirection, tint), side: T.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 16), material);
  mesh.scale.setScalar(2000); mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.name = 'Sky dome'; mesh.userData.cameraOcclusion = 'keep';

  // Light the world from the same sky. Rendered once per course load.
  const envScene = new T.Scene(), envMesh = new T.Mesh(mesh.geometry, material);
  envMesh.scale.setScalar(50); envScene.add(envMesh);
  const bake = () => { const pmrem = new T.PMREMGenerator(renderer), made = pmrem.fromScene(envScene, 0, 0.1, 100); pmrem.dispose(); return made; };
  let target = bake();
  const initialPower=material.uniforms.sunPower.value||tint?.sunPower||SKY[weather]?.sunPower||.5;

  return {
    mesh,
    get environment() { return target.texture; },
    /** v8.99: after the picture was lost and given back (the graphics card took everything away): the sky's light, painted again */
    rebake() { target.dispose(); target = bake(); return target.texture; },
    intensity: { sunny: 0.5, rain: 0.55, snow: 0.6, night: 0.3 }[weather] ?? 0.5,
    // No PMREM allocation while dragging. Re-bake the reflections once
    // the user releases the slider.
    paint(nextWeather,direction,nextTint) {
      const incoming=uniformsFor(nextWeather,direction,nextTint);
      for(const key of Object.keys(incoming))material.uniforms[key].value=incoming[key].value;
      setClouds(nextWeather,direction);
    },
    pointAt(direction,lit,moon) {
      if(moon){
        material.uniforms.moonDirection.value.fromArray(moon.direction);
        material.uniforms.moonRadius.value=moon.radius;
        material.uniforms.moonFraction.value=moon.fraction;
      }
      material.uniforms.sunDirection.value.copy(direction);
      material.uniforms.sunPower.value=lit?initialPower:0;
      setClouds(weather,direction);
    },
    update(camera) { mesh.position.copy(camera.position); },
    dispose() { target.dispose(); material.dispose(); mesh.geometry.dispose(); },
  };
}
