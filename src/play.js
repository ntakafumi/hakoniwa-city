import {wetRows} from './style/wet-rows.js';
import {posePair} from './style/frame-uploads.js';
import {panePasses} from './style/pane-passes.js';
import {guideFigure} from './guide-figure.js';
import {parseAvatar} from './style/sparse-avatar.js';
import { disposeAvatar } from './style/avatar-resources.js';
import {waterSample} from './style/water-view.js';
import {vistaCache} from './style/court-vista.js';
import { arrivalHeading, namedDestination, approachPoint, walkingEntrances } from './arrival.js';
import { frameBudgetStep, frameSize } from './style/frame-budget.js';
import { namedMotion, motionCredits } from './style/avatar-motion.js';
// Walk, run and jump inside the town. The render loop, camera, character GLB loading, recording and GLB export are here too.
import { characterFill } from './style/street-light.js';
import { surfaceFinish } from './style/surfaces.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { C } from './surface.js';
import { t } from './i18n.js';
import { createPostPipeline, stabiliseSunShadow } from './style/post-pipeline.js';
import { createSkyDome, advanceWind } from './style/sky.js';
import { createPuffs, leafMark } from './life.js';
import { createFollowRig } from './style/follow-rig.mjs';

// What a finish changes in the light itself, per weather: sky colours, sun (key), sky light (fill), reflections (env). See also FINISH_LOOK in post-pipeline.js.
export const FINISH_LIGHT = {
  real: {
    sunny: { sky: { clearDay: true }, sun: 1.84, fill: 1.04, env: .52, bounce: '#cbbda9', skyMix: ['#c8ddef', .70] },
    rain: { fill: 1.12, env: .85, bounce: '#b3aca0' },
    night: { fill: .84, env: .72, bounce: '#6b594b', sun:.78 },
  },
  // 'crisp': a deeper blue overhead, a stronger sun against a little less light from the sky, and warm light coming back up off the sunlit ground
  crisp: { sunny: { sky: { top: '#2a78dc', horizon: '#b4d8f0' }, sun: 1.55, fill: 1.15, env: 0.5, bounce: '#d8c9a8', skyMix: ['#efe9df', 0.7] } },
};

const MOVE_KEYS = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

// finish: 'takabounce' = post-processing (ambient shading, glow, colour grading) and a painted sky / 'anime' = the same plus outlines and colour steps / 'plain' = none (lighter)
export function createGame(view, { sound = null, onStatus = () => {}, onAutoLight = () => {}, finish = 'crisp' } = {}) {
  // 'high-performance': on a laptop with two graphics chips (most Windows laptops with a GeForce or Radeon) the browser otherwise gives a page the
  // weak one built into the processor. This was written and tuned on one fast Mac; nothing in it is Mac-only, but it never asked for the fast chip.
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Which graphics chip the browser gave this page (shown on the page, so that someone whose laptop has a fast chip can see when it is not the one in
  // use), and whether it is no chip at all: a software renderer draws a frame or two a second, so there the page starts in 'run lighter' at once.
  const gpu = (() => { try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); const raw = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
      const name = (raw.match(/ANGLE \([^,]*,\s*([^,]+?)(?:\s+Direct3D|\s+\(0x|,|\)|$)/)?.[1] || raw).replace(/\s+/g, ' ').trim().slice(0, 48);
      return { name, software: /swiftshader|llvmpipe|software|basic render/i.test(raw), integrated: /intel|uhd|iris|radeon\(tm\) graphics|vega \d|adreno|mali/i.test(raw) && !/arc|rtx|gtx|geforce|radeon rx|radeon pro|apple/i.test(raw) }; } catch { return { name: '', software: false, integrated: false }; } })();
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', t('canvas.label'));
  view.prepend(canvas);
  const scene3 = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 6000);
  let baseFov = 50, heading = 0, stuckTime = 0;
  const rig = createFollowRig();                                         // Follows as TakaBounce Campus 3D does (height follows with a lag, the view widens a little when running, the body leans)
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.minDistance = 2.5; controls.maxPolarAngle = Math.PI * 0.495;
  const pipeline = createPostPipeline(renderer), panes=panePasses(THREE);
  let skyDome = null, finishMode = finish;
  const applyFinish = () => {
    const on = finishMode !== 'plain';
    renderer.toneMapping = on ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;       // with post-processing on, tone mapping happens inside it
    pipeline.configure({ post: on, ao: on, bloom: on, msaa: on ? 4 : 0 });
    leafMark.value = on ? 0.2 : 1;
  };
  let lightOn = false, qualityLock = false;                                                    // 'run lighter': see setLight
  const sizing = frameSize(view, renderer, camera, pipeline,
    () => qualityLock ? 2 : Math.min(window.devicePixelRatio, lightOn ? 1 : 2));
  applyFinish();
  new ResizeObserver(sizing.request).observe(view);
  sizing.apply();

  // The built-in articulated figure is hidden immediately on a successful GLB load.
  const player = new THREE.Group(), avatar = new THREE.Group();
  player.add(avatar); scene3.add(player);
  const guide = guideFigure(), proxy = guide.group;
  avatar.add(proxy);
  const fill = characterFill(player.matrixWorld); fill.install(proxy);
  const lantern = new THREE.PointLight('#ffd8a8', 0, 13, 1.5);           // A small light near the character at night. It is not a child of the character, so the number of lights stays the same when the reflection is drawn

  // First entry into view can block on linking a previously unseen shader.
  // Submit only these variants after the corresponding first draw, while
  // the render target, lights and global clipping still match that pass.
  let primeMain=false, primeWet=false;
  function primeStreet(view, wet) {
    if (wet ? !primeWet : !primeMain) return;
    if (wet) primeWet=false; else primeMain=false;
    const batch=new THREE.Group(), seen=new Set();
    const collect=o=>{
      if (!o.isMesh || !o.material?.isMeshStandardMaterial) return;
      if (wet ? o.name!=='Bicycles' && o.name!=='Vending glass' : o.name!=='Lot weeds') return;
      const key=o.name+':'+!!o.isInstancedMesh+':'+!!o.instanceColor;
      if (seen.has(key)) return;
      seen.add(key);
      // Borrow references only. Object3D.add would reparent the actual props.
      batch.children.push(o);
    };
    world.city.traverse(collect);
    world.environment.traverse(collect);
    if (!batch.children.length) return;
    // r180 defers the link check and uniform lookup until first use.
    // Resolve only the selected programs once while the city is opening.
    const materials=renderer.compile(batch,view,scene3);
    for (const mat of materials || []) {
      renderer.properties?.get(mat)?.currentProgram?.getUniforms?.();
    }
  }
  function primeMainStreet() { primeStreet(camera,false); }
  let world = null, policy = 'free', spawn = null, following = true;
  let mixer = null, actions = {}, active = null, mode = null, model = null, modelTurn = 0, loadVersion = 0;
  let velocity = 0, grounded = true, jumpRequested = false, recording = null, avatarCredits = [];
  const keys = new Set();
  // An embedding can provide a thumb stick without synthesising keys.
  // Both input methods share camera-relative movement, collision and gait.
  let padX=0,padZ=0,padRun=false;
  function walkInput(right=0,forward=0,run=false) {
    padX=Number.isFinite(right)?Math.max(-1,Math.min(1,right)):0;
    padZ=Number.isFinite(forward)?Math.max(-1,Math.min(1,forward)):0;
    padRun=!!run && !!(padX||padZ);
  }
  function requestJump(){jumpRequested=true;}

  function animate(next) {
    if (mode === next) return;
    const previous = active;
    mode = next;
    active = actions[next] || (next === 'run' ? actions.walk : null) || actions.idle || null;
    if (previous === active) return;
    previous?.fadeOut(0.12);
    active?.reset().setEffectiveWeight(1).fadeIn(0.12).play();
  }
  const surface = () => world.walkSurface || world.surface;
  function free(x, z, y) {
    const s = surface();
    if (!s.canWalk(x, z, y, policy)) return false;
    const r = 0.35;                                                      // keep a body's width away from buildings
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      if (Math.abs(x + dx) >= s.half || Math.abs(z + dz) >= s.half) return false;
      if (s.classAt(x + dx, z + dz) === C.BUILDING && !s.deck.at(x + dx, z + dz)) return false;
    }
    return true;
  }
  // how far you can go from (x, z) in the direction (dx, dz) without hitting a building
  function clearRun(x, z, dx, dz, limit) {
    const s = surface();
    for (let d = 0.5; d <= limit; d += 0.5) {
      const px = x + dx * d, pz = z + dz * d;
      if (Math.abs(px) >= s.half || Math.abs(pz) >= s.half) return limit;
      if (s.classAt(px, pz) === C.BUILDING && !s.deck.at(px, pz)) return d - 0.5;
    }
    return limit;
  }
  let wantDistance = 8, lastDistance = -1;
  let approach=null;
  function placeAtEntrance(point){
    approach=point;
    if (!model) guide.reset();
    spawn=point?[point.x,point.z]:surface().spawn(policy);
    player.visible = Boolean(spawn);
    if (!spawn) return onStatus('status.noSpawn');
    player.position.set(spawn[0], surface().groundAt(spawn[0], spawn[1], null), spawn[1]);
    velocity = 0; grounded = true; wasGrounded = true; sound?.reset(world); player.rotation.y = heading = 0;
    if (following) setCamera('follow');
  }
  function resetPosition() {
    const site=namedDestination(world.scene.name,walkingEntrances(world.surface));
    placeAtEntrance(approachPoint(world.surface,policy,site));
  }
  function visitEntrance(id){
    if(!world)return false;
    const site=walkingEntrances(world.surface).find(m=>m.id===id);
    const point=approachPoint(world.surface,policy,site);
    if(!point)return false;
    const already=following;
    placeAtEntrance(point);
    if(!already)setCamera('follow');
    return true;
  }
  function setCamera(kind) {
    following = kind === 'follow';
    controls.enablePan = !following;
    // A pedestrian can look up at roofs and towers. Orbit mode still
    // stops above the horizon, and the ground guard runs after controls.
    controls.maxPolarAngle = Math.PI * (following ? .615 : .495);
    if (world) world.fog.density = world.fogDensity * fogFactor();
    if (following) {
      controls.maxDistance = 60;
      const front=approach&&Math.hypot(player.position.x-approach.x,player.position.z-approach.z)<.15;
      const lift=front?(approach.lift||0):0;
      controls.target.copy(player.position).add(new THREE.Vector3(0,front?1.92+1.25*lift:1.3,0));
      const best=front?approach.yaw:arrivalHeading(surface(),player.position,policy,[
        ...(world.surface.landmarkSites||[]), ...(world.surface.ridePads||[])
      ],clearRun);
      const back = Math.min(6.0, Math.max(2.5, clearRun(player.position.x, player.position.z, Math.sin(best), Math.cos(best), 14) - 0.6));
      camera.position.copy(controls.target).add(new THREE.Vector3(Math.sin(best) * back, front?.132-lift*back:.19+back*.094, Math.cos(best) * back));
      player.rotation.y = heading = best + Math.PI;
      rig.reset({ x: player.position.x, y: player.position.y, z: player.position.z, heading });
      wantDistance = camera.position.distanceTo(controls.target); lastDistance = -1;
    } else {
      const size = world.scene.size;
      controls.maxDistance = size * 3;
      controls.target.set(0, surface().heightAt(0, 0), 0);
      camera.position.set(size * 0.55, size * 0.6, size * 0.75);
    }
    controls.update();
  }
  const lightingFor=look=>({...(FINISH_LIGHT[finishMode]?.[look]||{}),...(globalThis.hakoniwaLook?.light||{})});
  const fogFactor=()=>following?1:world.preset?.architecturalDetail?.22:.3;
  function paintSky(look) {
    const lighting=lightingFor(look);
    skyDome?.paint(look,world.sunDirection,{...world.skyTint,...lighting.sky});
  }
  const gardenView=vistaCache();
  let resumeGarden=0;
  function dressWorld() {
    resumeGarden=0;gardenView.invalidate(!world?.glazing?.vista);
    world.urbanNight?.(finishMode === 'real');
    fill.update(world);
    surfaceFinish(world.city, finishMode === 'real');                                              // swap the sky and ambient light to match the current finish
    if (skyDome) { scene3.remove(skyDome.mesh); skyDome.dispose(); skyDome = null; }
    const on = finishMode !== 'plain';
    world.paintedSky.visible = !on;
    if (on) {
      const L = lightingFor(world.look);      // (hakoniwaLook: tuning from the console; call game.setFinish again to apply)
      skyDome = createSkyDome(renderer, world.look, world.sunDirection, { ...world.skyTint, ...(L.sky || {}) });
      scene3.add(skyDome.mesh);
      scene3.environment = skyDome.environment; scene3.environmentIntensity = skyDome.intensity * 0.7 * (L.env ?? 1);   // less light from all round, so that shadows read as shadows
      const fill = 0.82 * (L.fill ?? 1), key = L.sun ?? 1;
      world.hemi.intensity *= fill / (world.hemi.userData.scale ?? 1); world.hemi.userData.scale = fill;
      world.sun.intensity *= key / (world.sun.userData.scale ?? 1); world.sun.userData.scale = key;
      world.hemi.userData.bounce = L.bounce || null; world.hemi.userData.skyMix = L.skyMix || null; { const h = world.hemi; h.userData.baseSky ??= h.color.clone(); h.color.copy(h.userData.baseSky); if (L.skyMix) h.color.lerp(new THREE.Color(L.skyMix[0]), L.skyMix[1]); }   // (the light in the shade: a pale sky, not a blue one)
      if (L.bounce) world.hemi.groundColor.set(L.bounce);
      pipeline.setWeather(world.look, finishMode);
    } else { scene3.environment = null; world.hemi.intensity /= (world.hemi.userData.scale ?? 1); world.hemi.userData.scale = 1; world.sun.intensity /= (world.sun.userData.scale ?? 1); world.sun.userData.scale = 1; world.hemi.userData.bounce = null; world.hemi.userData.skyMix = null; if (world.hemi.userData.baseSky) world.hemi.color.copy(world.hemi.userData.baseSky); }
  }
  let backdropOn = null;                                              // The backdrop is off by default (the page's checkbox turns it on). While null, the preset decides
  // Distance-culled batches are static leaves. Three otherwise composes
  // their transforms on every frame, even when no pass can see them.
  let drawingCity = false;
  // In a render pass, adjacent static batches usually share a parent.
  // Test that parent once per run of siblings. Only identity-on-identity
  // transforms can bypass both local and world matrix writes.
  const originMatrix=new THREE.Matrix4();
  let lastParent=null,parentAtOrigin=false;
  function updateDetailMatrix(force) {
    if (drawingCity && !this.children.length) {
      if (!this.visible && this.userData.cull) return;
      // World-space batches have identity local transforms. Copy the actual
      // parent (including export/camera offsets), never assume it is identity.
      const p=this.position,q=this.quaternion,s=this.scale;
      if (this.matrixAutoUpdate && this.matrixWorldAutoUpdate && this.parent &&
          p.x===0 && p.y===0 && p.z===0 && q.x===0 && q.y===0 && q.z===0 && q.w===1 &&
          s.x===1 && s.y===1 && s.z===1) {
        if(lastParent!==this.parent){
          lastParent=this.parent;
          parentAtOrigin=lastParent.matrixWorld.equals(originMatrix);
        }
        if(parentAtOrigin && this.hakoAtOrigin && !this.matrixWorldNeedsUpdate)return;
        this.matrix.identity();
        this.matrixWorld.copy(this.parent.matrixWorld);
        this.hakoAtOrigin=parentAtOrigin;
        this.matrixWorldNeedsUpdate=false;
        return;
      }
    }
    this.hakoAtOrigin=false;
    THREE.Object3D.prototype.updateMatrixWorld.call(this,force);
  }
  function setWorld(next, { keep = false } = {}) {
    const stay = keep && world && spawn ? { x: player.position.x, z: player.position.z, offset: camera.position.clone().sub(controls.target), target: controls.target.clone(), facing: heading } : null;
    approach=null;
    if (world) { scene3.remove(world.city, world.environment); }
    // Reflection uniforms belong to the old town. Release unused render
    // targets on a weather or map change, even if their size is unchanged.
    wetView.u = lastGlass.uniforms = null;
    if (!next.ground?.wetReflection) pavementTarget.dispose();
    if (!next.water?.userData.reflection) mirror.target.dispose();
    auto.frames = 0; auto.time = 0; auto.skip = true; if (!lightOn) { auto.step = 0; auto.good = 0; }   // a new town is measured afresh
    world = next; wasGrounded=true; sound?.reset(next); if (backdropOn != null) world.setBackdrop?.(backdropOn); world.setLight?.(lightOn);
    scene3.add(world.city, world.environment);
    primeMain=primeWet=true;
    world.city.traverse(o=>{
      if (o.isMesh && !o.isSkinnedMesh && !o.children.length &&
          o.updateMatrixWorld===THREE.Object3D.prototype.updateMatrixWorld)
        o.updateMatrixWorld=updateDetailMatrix;
    });
    scene3.fog = world.fog;
    renderer.toneMappingExposure = world.exposure;
    dressWorld();
    lantern.intensity = world.look === 'night' ? (world.lightField ? .65 : 7) : 0;                      // at night, light the surroundings of the character softly
    const at = stay && surface().nearestFree(stay.x, stay.z, policy, 12);
    if (at) {                                                            // if only time, weather or season changed, keep the same place and heading and change only the scenery
      spawn = at; player.visible = true;
      player.position.set(at[0], surface().groundAt(at[0], at[1], null), at[1]);
      heading = stay.facing; velocity = 0; grounded = true;
      if (following) { controls.target.copy(player.position).add(new THREE.Vector3(0, 1.3, 0)); camera.position.copy(controls.target).add(stay.offset); rig.reset({ x: at[0], y: player.position.y, z: at[1], heading }); lastDistance = -1; }
      else { controls.target.copy(stay.target); camera.position.copy(stay.target).add(stay.offset); }
      world.fog.density = world.fogDensity * fogFactor();
      controls.update();
      return;
    }
    resetPosition();
    setCamera(following ? 'follow' : 'orbit');
  }
  function setFinish(mode) { finishMode = mode; applyFinish(); pipeline.setToon(mode === 'anime' ? 1 : 0); if (world) dressWorld(); }

  canvas.addEventListener('pointerdown', () => canvas.focus());
  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!(event.code in MOVE_KEYS) && !['ShiftLeft', 'ShiftRight', 'Space'].includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'Space' && !event.repeat) jumpRequested = true;
    keys.add(event.code);
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  const clearKeys = () => { keys.clear(); walkInput(); jumpRequested = false; };
  canvas.addEventListener('blur', clearKeys); window.addEventListener('blur', clearKeys);
  // After a setting is changed (time of day, weather, a slider, opening a file) the keyboard goes back to the view. Otherwise it stays on the control
  // just used, and the arrow keys change that control instead of moving the character — which looks as if the character had stopped working.
  document.addEventListener('change', event => { const t = event.target; if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && ['range', 'checkbox', 'file', 'radio', 'color'].includes(t.type))) canvas.focus({ preventScroll: true }); });
  // Movement keys pressed while nothing in particular has the keyboard (the page itself, or a button just clicked) also go to the character
  window.addEventListener('keydown', event => { const t = event.target; if (t === canvas || event.ctrlKey || event.metaKey || event.altKey) return;
    if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement || t?.isContentEditable) return;
    if (!(event.code in MOVE_KEYS) && !['ShiftLeft', 'ShiftRight', 'Space'].includes(event.code)) return;
    if (event.code === 'Space' && t instanceof HTMLButtonElement) return;                                   // (Space on a button presses the button)
    event.preventDefault(); if (event.code === 'Space' && !event.repeat) jumpRequested = true; keys.add(event.code); });

  // Loads the character GLB. height is the character's height in the game (m).
  // Uses animations whose names start with idle / walk / run / jump (Idle_preview, Walk and so on).
  async function loadAvatar(buffer, { height: wanted = 1.7 } = {}) {
    const version = ++loadVersion;
    const {data,atlas}=await parseAvatar(GLTFLoader,buffer);
    const incoming = data.scene;
    if (version !== loadVersion) { disposeAvatar(incoming); return null; }
    const box = new THREE.Box3().setFromObject(incoming, true), height = box.max.y - box.min.y;
    if (!Number.isFinite(height) || height < 1e-5) {
      disposeAvatar(incoming);
      throw new Error(t('status.noHeight'));
    }
    const center = box.getCenter(new THREE.Vector3()), scale = wanted / height, holder = new THREE.Group();
    holder.scale.setScalar(scale);
    holder.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    holder.add(incoming);
    const owner = new THREE.AnimationMixer(incoming), clips = {}, assigned = {};
    // Keep facial motion independent of locomotion crossfades and reassignment.
    if (data.parser.json.asset.extras?.takanyan === 'HD-03') {
      const life = data.animations.findIndex(c => c.name === 'Takanyan_Life');
      if (life >= 0) {
        const [clip] = data.animations.splice(life, 1);
        owner.clipAction(clip, incoming, THREE.AdditiveAnimationBlendMode).play();
      }
    }
    const bindClip = (state, clip) => {
      assigned[state] = data.animations.indexOf(clip);
      if (!clip) return;
      // Movement comes from the keys. If a clip carries the body forward, only that horizontal travel is removed (the bob stays).
      const inPlace = clip.clone();
      for (const track of inPlace.tracks) {
        if (!track.name.endsWith('.position') || track.getValueSize() !== 3) continue;
        const v = track.values, last = v.length - 3;
        if (Math.hypot(v[last] - v[0], v[last + 2] - v[2]) * scale < wanted * 0.12) continue;
        for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
      }
      const action = owner.clipAction(inPlace);
      if (state === 'jump') { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
      clips[state] = action;
    };
    for (const [state, patterns] of Object.entries({ idle: [/^idle/i, /stand/i], walk: [/^walk/i, /^jog/i], run: [/^run/i, /^jog/i], jump: [/^jump/i, /jump/i] })) {
      const clip = patterns.map(p => data.animations.find(a => p.test(a.name))).find(Boolean) || namedMotion(data.animations, state);
      bindClip(state, clip);
    }
    // Keep the current character playable until its replacement is ready.
    incoming.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    fill.install(incoming,wanted,atlas);
    if (model) {
      mixer.stopAllAction();
      mixer.uncacheRoot(mixer.getRoot());
      avatar.remove(model);
      disposeAvatar(model);
    }
    model = holder; avatar.add(model); proxy.visible = false; avatar.rotation.y = modelTurn = 0;
    mixer = owner; actions = clips;
    api.avatarMotions = {
      names: data.animations.map(a => a.name), assigned,
      assign(state, index) {
        if (owner !== mixer || !Object.hasOwn(assigned, state) || !Number.isInteger(index) ||
            index < -1 || index >= data.animations.length) return;
        const next = mode || 'idle';
        const old = actions[state];
        if (old) {
          old.stop();
          mixer.uncacheClip(old.getClip());
          delete actions[state];
        }
        bindClip(state, data.animations[index]);
        mode = null;
        animate(next);
        return Object.keys(actions);
      }
    };
    const extras = data.parser.json.asset?.extras;                       // if the motion needs a licence notice, put it in recordings
    avatarCredits = motionCredits(extras);
    mode = active = null; animate('idle');
    return Object.keys(actions);
  }
  const turnAvatar = () => { modelTurn += Math.PI; avatar.rotation.y = modelTurn; };

  // load and place the scene spec's extras.models (GLBs of landmarks and so on)
  async function loadModels(models = []) {
    const loaded = [];
    for (const item of models) {
      try {
        const data = await new GLTFLoader().loadAsync(new URL(item.url, document.baseURI).href);
        const object = data.scene, y = item.y ?? surface().heightAt(item.x, item.z);
        object.position.set(item.x, y, item.z); object.rotation.y = (item.rot || 0) * Math.PI / 180; object.scale.setScalar(item.scale || 1);
        object.name = item.name || 'Model'; object.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        world.city.add(object); loaded.push(object.name);
        const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());                 // placed models are solid too (approximated by a cylinder around the outline)
        surface().solids.circle(item.x, item.z, Math.max(0.2, Math.min(size.x, size.z) / 2), size.y, y);
      } catch (error) { onStatus('status.modelFailed', { url: item.url, message: error.message }); }
    }
    return loaded;
  }

  // Saves the current view as a photo (PNG), with the credits small at the bottom right.
  function takePhoto(credits = []) {
    frame(performance.now());
    const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height;
    const ctx = out.getContext('2d'); ctx.drawImage(canvas, 0, 0);
    const lines = [...credits, ...avatarCredits].filter(Boolean);
    if (lines.length) {
      const size = Math.max(11, Math.round(out.height / 68)), leading = size * 1.34;
      ctx.font = `${size}px system-ui, sans-serif`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      const w = Math.min(out.width, Math.max(...lines.map(line=>ctx.measureText(line).width)) + size*1.4);
      const h = lines.length * leading + size*.6;
      ctx.fillStyle = 'rgba(0,0,0,0.57)';
      ctx.fillRect(out.width-w, out.height-h, w, h);
      ctx.fillStyle = '#fff';
      lines.forEach((line,i)=>ctx.fillText(line,out.width-size*.7,out.height-size*.38-(lines.length-1-i)*leading,Math.max(1,w-size*1.4)));
    }
    return new Promise(resolve => out.toBlob(resolve, 'image/png'));
  }

  async function exportGLB() {
    const active=world, write=()=>new GLTFExporter().parseAsync(active.city,{binary:true});
    return active.treeDetail?active.treeDetail.fullResolution(write):write();
  }

  function startRecording(credits = []) {
    if (recording) return;
    if (!window.MediaRecorder) throw new Error(t('status.noRecorder'));
    const target = document.createElement('canvas'), scale = Math.min(1, 1280 / canvas.width);
    target.width = Math.round(canvas.width * scale); target.height = Math.round(canvas.height * scale);
    const context = target.getContext('2d', { alpha: false }), stream = target.captureStream(0), [track] = stream.getVideoTracks();
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6000000 }), chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(resolve => { recorder.onstop = () => { stream.getTracks().forEach(t => t.stop()); recording = null; resolve(chunks.length ? new Blob(chunks, { type: recorder.mimeType || 'video/webm' }) : null); }; });
    recorder.start(1000);
    const timer = setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), 180000);
    if (avatarCredits.length) credits = [...credits, ...avatarCredits];
    recording = { target, context, track, credits, last: -Infinity, stop: () => { clearTimeout(timer); if (recorder.state !== 'inactive') recorder.stop(); return done; }, done };
    return recording;
  }

  const puffs = createPuffs(); scene3.add(puffs, lantern);
  const sunPoint = new THREE.Vector3(); let blur = 0;
  // Reflection on water: the town is drawn once more (at half resolution) from a camera flipped in the water surface, and shown on the water material
  const mirror = { on: true, target: new THREE.WebGLRenderTarget(2, 2), camera: new THREE.PerspectiveCamera(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    clipOn: [], clipOff: [new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6)],       // keep exactly one clipping plane at all times (adding and removing one each frame switches materials, which causes flicker and load)
    bias: new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), look: new THREE.Vector3(), up: new THREE.Vector3() };
  mirror.clipOn.push(mirror.plane); renderer.clippingPlanes = mirror.clipOff;
  const pose=posePair();
  let sharingPose=false;
  const pavementTarget = new THREE.WebGLRenderTarget(2,2, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType
  });
  // Keep the projection paired with its image. Never interpolate between
  // different cameras. A small walking step may share one wet-road pass.
  const wetView={position:new THREE.Vector3(),person:new THREE.Vector3(),q:new THREE.Quaternion(),u:null};
  const reuseWater=waterSample();
  // The renderer already clears reflection targets on a normal pass.
  function drawReflection(view) {
    if (!(renderer.autoClear && renderer.autoClearColor && renderer.autoClearDepth && renderer.autoClearStencil)) renderer.clear();
    renderer.render(scene3, view);
  }
  function renderMirror(pavement=false) {
    const water = world.water, ground = world.ground;
    const u = pavement ? ground?.wetReflection : water?.userData.reflection;
    if (!u) return;
    const target=pavement ? pavementTarget : mirror.target;
    const level=pavement ? world.surface.heightAt(player.position.x,player.position.z) :
      (water.mirrorLevel?.(camera) ?? water.userData.level);
    if(pavement){
      if(lightOn || !Number.isFinite(level) || camera.position.y-level>14){
        u.uReflStrength.value=lightOn && finishMode==='real' && camera.position.y-level<14 ? -1 : 0;return;}
      u.uWetLevel.value=level;
    }
    if (!mirror.on || camera.position.y < level + 0.3) { u.uReflStrength.value = 0; return; }
    const tw = Math.max(2, Math.round(canvas.width / 2)), th = Math.max(2, Math.round(canvas.height / 2));
    if (target.width !== tw || target.height !== th) target.setSize(tw, th);
    if(pavement){
      const reuse=wetView.u===u && u.uReflStrength.value>0 && finishMode==='real' &&
        filmClock==null && !qualityLock && !recording &&
        previous-wetView.time<65 && previous>wetView.time &&
        wetView.width===tw && wetView.height===th && camera.fov===wetView.fov &&
        Math.abs(level-wetView.level)<.032 &&
        camera.position.distanceToSquared(wetView.position)<.036 &&
        player.position.distanceToSquared(wetView.person)<.032 &&
        Math.abs(camera.quaternion.dot(wetView.q))>.99994;
      wetView.u=null;
      if(reuse){ u.uWetLevel.value=wetView.level; return; }
      if(filmClock==null && !qualityLock && !recording && finishMode==='real'){
        wetView.position.copy(camera.position); wetView.person.copy(player.position);
        wetView.q.copy(camera.quaternion);
        wetView.time=previous; wetView.level=level; wetView.u=u;
        wetView.width=tw; wetView.height=th; wetView.fov=camera.fov;
      }
    }
    if(!pavement && !water.userData.seaBeyond && water.distanceInView) {
      camera.updateMatrixWorld();
      const distance=water.distanceInView(camera);
      const live=grounded && filmClock==null && !qualityLock && !recording && following;
      const reuse=reuseWater(live?u:null,previous,camera,level,tw,th,distance,
        !!world.surface.gardenCourt && !!water.mirrorLevel);
      if(distance===Infinity){u.uReflStrength.value=0;return;}
      if(reuse && u.uReflStrength.value>0)return;
    }
    const v = mirror.camera;
    camera.getWorldDirection(mirror.look).add(camera.position); mirror.look.y = 2 * level - mirror.look.y;
    v.position.set(camera.position.x, 2 * level - camera.position.y, camera.position.z);
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion); mirror.up.y *= -1;
    v.up.copy(mirror.up); v.lookAt(mirror.look);
    v.near = camera.near; v.far = camera.far; v.projectionMatrix.copy(camera.projectionMatrix); v.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    v.updateMatrixWorld(); // Camera also updates matrixWorldInverse.
    u.uReflMatrix.value.copy(mirror.bias).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const fitted=!pavement && !water.userData.seaBeyond &&
      water.distanceInView?.fit?.(v,u.uReflMatrix.value,target);
    mirror.plane.constant = -(level + 0.03);
    const auto = renderer.shadowMap.autoUpdate, hidden = pavement ? [water,ground,puffs].filter(Boolean) : [water,puffs,player];
    // The distant ocean shares the water shader. It must not sample its
    // own reflection target during this pass.
    if(water?.userData.seaBeyond){
      const sea=world.environment.getObjectByProperty('uuid',water.userData.seaBeyond);
      if(sea)hidden.push(sea);
    }
    renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = mirror.clipOn;
    for (const o of hidden) o.userData.wasVisible = o.visible, o.visible = false;
    const parentTarget=renderer.getRenderTarget();
    if(pavement){
      // Preserve the full viewport and mirrored projection. The sampler can
      // only reach the guarded rows, even if this texture is reused.
      const rows=wetRows(v,level,th);
      target.scissor.set(0,0,tw,rows);
      target.scissorTest=rows<th;
    }
    if(pavement && drawingCity && model){sharingPose=true;pose.begin(model);}
    try { renderer.setRenderTarget(target); drawReflection(v); if (pavement && primeWet) primeStreet(v,true); }
    finally {
      if(pavement)target.scissorTest=false;
      if(fitted)target.viewport.set(0,0,tw,th);
      renderer.setRenderTarget(parentTarget);
      for(const o of hidden)o.visible=o.userData.wasVisible;
      renderer.clippingPlanes=mirror.clipOff; renderer.shadowMap.autoUpdate=auto;
    }
    u.uRefl.value = target.texture; u.uReflStrength.value = pavement && finishMode === 'real' ? 1 : world.look === 'night' ? 1.0 : 0.75;
    return true;
  }
  // One planar pass, independent of pane count. Choose a front-facing
  // street elevation near the centre of the view. Distant glass uses the sky.
  const streetTarget=new THREE.WebGLRenderTarget(2,2);
  const paneCentre=new THREE.Vector3(), paneNormal=new THREE.Vector3(), toPane=new THREE.Vector3();
  const facadePlane=new THREE.Plane();
  // Glazing quads are static in city coordinates. Reduce them to one record
  // per pane once, keeping the cache lifetime tied to the geometry.
  const paneCache = new WeakMap();
  function paneData(g){
    if(paneCache.has(g))return paneCache.get(g);
    const {position,normal}=g.attributes, data=new Float32Array(Math.floor(position.count/6)*7);
    for(let i=0,k=0;i+5<position.count;i+=6,k+=7){
      paneCentre.fromBufferAttribute(position,i);
      toPane.fromBufferAttribute(position,i+2);
      data[k+6]=Math.min(4,paneCentre.distanceTo(toPane));
      paneCentre.lerp(toPane,.5).toArray(data,k);
      paneNormal.fromBufferAttribute(normal,i).toArray(data,k+3);
    }
    paneCache.set(g,data);
    return data;
  }
  // Preserve the original UVs and pixel density. Crop both the frustum
  // (object culling) and the viewport (raster work), never the sample matrix.
  const cropMatrix=new THREE.Matrix4(),corner=new THREE.Vector4();
  const cornerIndices=[0,1,2,5], mainClip=new THREE.Matrix4();
  function cropGlazing(sheet,v,project,w,h){
    const plane=facadePlane,n=plane.normal;
    const shift=18/(9+Math.abs(plane.distanceToPoint(camera.position)));
    camera.updateMatrixWorld();
    mainClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const guard=keys.size?1.16:1.012;
    let left=1,right=0,bottom=1,top=0;
    for(const mesh of sheet.meshes){
      if(!mesh.visible)continue;
      const g=mesh.geometry;
      if(Math.abs(plane.distanceToPoint(g.boundingSphere.center))>g.boundingSphere.radius+.51)continue;
      const data=paneData(g),pos=g.attributes.position;
      for(let k=0,i=0;k<data.length;k+=7,i+=6){
        // Match the shader's alignment and plane falloff, including panes
        // which cross the edge of the reflection band.
        const dot=Math.abs(n.x*data[k+3]+n.y*data[k+4]+n.z*data[k+5]);
        if(dot<.969)continue;
        let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
        let d0=Infinity,d1=-Infinity,behind=0,outside=15,unseen=15;
        for(const j of cornerIndices){
          paneCentre.fromBufferAttribute(pos,i+j);
          const d=plane.distanceToPoint(paneCentre);
          d0=Math.min(d0,d);d1=Math.max(d1,d);
          // The virtual camera can see panes that never contribute a
          // fragment to the main view. Keep a guard for the next step.
          corner.set(paneCentre.x,paneCentre.y,paneCentre.z,1).applyMatrix4(mainClip);
          const edge=corner.w*guard;
          unseen&=(corner.x< -edge?1:0)|(corner.x>edge?2:0)|
                  (corner.y< -edge?4:0)|(corner.y>edge?8:0);
          paneCentre.addScaledVector(n,-d*shift);
          corner.set(paneCentre.x,paneCentre.y,paneCentre.z,1).applyMatrix4(project);
          outside &= (corner.x<0?1:0)|(corner.x>corner.w?2:0)|
                     (corner.y<0?4:0)|(corner.y>corner.w?8:0);
          if(corner.w<=.001){behind++;continue;}
          const x=corner.x/corner.w,y=corner.y/corner.w;
          x0=Math.min(x0,x);x1=Math.max(x1,x);
          y0=Math.min(y0,y);y1=Math.max(y1,y);
        }
        if(unseen||outside||d0>.51||d1<-.51||behind===4)continue;
        // A panel spanning the camera plane needs homogeneous clipping.
        // Keep the full projection in this rare close-up case.
        if(behind){left=bottom=0;right=top=1;break;}
        if(x1<=0||y1<=0||x0>=1||y0>=1)continue;
        left=Math.min(left,x0);right=Math.max(right,x1);
        bottom=Math.min(bottom,y0);top=Math.max(top,y1);
      }
    }
    if(left>=right||bottom>=top)return false;
    // Guard pixels for bilinear filtering and the slight bend in shop glass.
    const pad=keys.size?34:4;
    const x=Math.max(0,Math.floor(left*w)-pad), y=Math.max(0,Math.floor(bottom*h)-pad);
    const width=Math.min(w,Math.ceil(right*w)+pad)-x;
    const height=Math.min(h,Math.ceil(top*h)+pad)-y;
    // Peripheral glass borrows this pass but must never sample pixels
    // left in the target from an earlier view.
    sheet.uniforms.uStreetBounds.value.set((x+1.5)/w,(y+1.5)/h,(x+width-1.5)/w,(y+height-1.5)/h);
    streetTarget.viewport.set(x,y,width,height);
    streetTarget.scissor.copy(streetTarget.viewport);
    streetTarget.scissorTest=true;
    cropMatrix.set(w/width,0,0,(w-2*x-width)/width,
                   0,h/height,0,(h-2*y-height)/height,
                   0,0,1,0, 0,0,0,1);
    v.projectionMatrix.premultiply(cropMatrix);
    v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    return true;
  }
  // The reflected texture is projected in world coordinates. During a small
  // walking step the previous projection can be reused for up to two intervening
  // frames. The main camera, character, shadows and glazing are always live.
  const lastGlass={uniforms:null,reused:0,position:new THREE.Vector3(),eye:new THREE.Vector3(),
    rotation:new THREE.Quaternion(),time:-Infinity,projection:new THREE.Matrix4()};
  // At walking speed a light-budget frame may sample the preceding
  // shadow transform. Never reuse after turning, jumping or changing maps.
  const shadowSample={eye:new THREE.Vector3(),foot:new THREE.Vector3(),
    rotation:new THREE.Quaternion(),sun:null,paused:false};
  function prepareShadow(){
    const sun=world.sun,shadow=sun.shadow;
    const sample=shadowSample;
    const enabled=lightOn && following && !qualityLock && !recording && filmClock==null &&
      shadow.autoUpdate && !shadow.needsUpdate && shadow.map && grounded;
    if(enabled && sun===sample.sun && model===sample.model &&
        previous-sample.time>0 && previous-sample.time<58 && sample.size===shadow.mapSize.x &&
        sample.eye.distanceToSquared(camera.position)<.075 &&
        sample.foot.distanceToSquared(player.position)<.058 &&
        Math.abs(sample.rotation.dot(camera.quaternion))>.9997){
      shadow.autoUpdate=false;
      sample.paused=true;
      sample.sun=null;
      return;
    }
    sample.sun=enabled?sun:null;
    if(enabled){
      sample.eye.copy(camera.position);sample.foot.copy(player.position);
      sample.rotation.copy(camera.quaternion);sample.size=shadow.mapSize.x;
      sample.time=previous; sample.model=model;
    }
  }
  // Keep reflection cameras, export and shadow casters independent.
  let contactReady=false;
  scene3.onBeforeRender=(_renderer,_scene,view)=>{
    // The wet pass and main view use the same world-space foot positions.
    // Water hides the avatar, so it cannot provide the main view's contact.
    if(world && (!drawingCity || !contactReady)){
      fill.contact(world,player,model || proxy,finishMode==='real');
      contactReady=drawingCity && _renderer.getRenderTarget()===pavementTarget;
    }
    if(view===camera && world){
      prepareShadow();
      // Secondary views sample the previous shadow map from other
      // directions. Keep the complete map whenever they can be visible.
      const extra=mirror.on&&(world.water?.userData.reflection?.uReflStrength?.value>0||
        world.ground?.wetReflection?.uReflStrength?.value>0||world.glazing?.vista);
      world.visibility?.hide(view,null,world.sun,!extra&&!qualityLock&&!recording&&filmClock==null&&following);
    }
    else if(view===mirror.camera)
      world?.visibility?.hide(view,mirror.plane);
  };
  scene3.onAfterRender=(_renderer,_scene,view)=>{
    if(view===camera && shadowSample.paused){
      world.sun.shadow.autoUpdate=true;
      shadowSample.paused=false;
    }
    if(view===camera || view===mirror.camera)world?.visibility?.restore();
  };
  function reflectStreet(){
    const sheet=world.glazing;
    if(!sheet)return;
    const u=sheet.uniforms;
    u.uStreetOn.value=0;
    if(!qualityLock||lightOn||!mirror.on)return;
    const look=camera.getWorldDirection(mirror.look);
    let best=.035;
    for(const mesh of sheet.meshes){
      if(!mesh.visible) continue;
      const g=mesh.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      if(g.boundingSphere.distanceToPoint(camera.position)>23)continue;
      if(g.boundingBox && g.boundingBox.distanceToPoint(camera.position)>23)continue;
      const panes=paneData(g);
      for(let i=0;i<panes.length;i+=7){
        paneCentre.fromArray(panes,i);
        toPane.subVectors(camera.position,paneCentre);
        const d2=toPane.lengthSq();
        if(d2>529||d2<.36)continue;
        const distance=Math.sqrt(d2), extent=panes[i+6];
        toPane.divideScalar(distance);
        paneNormal.fromArray(panes,i+3);
        const face=toPane.dot(paneNormal), aim=-look.dot(toPane);
        if(aim<.75||face<.35)continue;
        const previous=u.uStreetPlane.value;
        const stable=Math.abs(previous.x*paneCentre.x+previous.y*paneCentre.y+previous.z*paneCentre.z+previous.w)<.1;
        const score=face*(aim-.75)*extent/distance*(stable?1.08:1);
        if(score>best){best=score;facadePlane.setFromNormalAndCoplanarPoint(paneNormal,paneCentre);}
      }
    }
    if(best===.035)return;
    const n=facadePlane.normal,v=mirror.camera;
    const w=Math.min(1024,Math.ceil(canvas.width/2)),h=Math.ceil(w/camera.aspect);
    const plane=u.uStreetPlane.value;
    const elapsed=previous-lastGlass.time;
    const canReuse=lastGlass.uniforms===u && !recording && grounded &&
      elapsed>0 && elapsed<=85 && lastGlass.reused<2 && player.position.distanceToSquared(lastGlass.position)<.1024 &&
      camera.position.distanceToSquared(lastGlass.eye)<.1024 &&
      Math.abs(camera.quaternion.dot(lastGlass.rotation))>.99997 &&
      Math.abs(camera.projectionMatrix.elements[0]-lastGlass.projection.elements[0])<.009 &&
      Math.abs(camera.projectionMatrix.elements[5]-lastGlass.projection.elements[5])<.009 &&
      streetTarget.width===w && streetTarget.height===h &&
      Math.abs(plane.w-facadePlane.constant)<.003 && n.dot(plane)>.999999 &&
      Math.abs(facadePlane.distanceToPoint(camera.position))>3 &&
      Array.from(keys).some(code=>MOVE_KEYS[code]);
    if(canReuse){lastGlass.reused++;u.uStreetOn.value=1;return;}
    lastGlass.uniforms=null;lastGlass.reused=0;
    if(streetTarget.width!==w||streetTarget.height!==h)streetTarget.setSize(w,h);
    v.position.copy(camera.position).addScaledVector(n,-2*facadePlane.distanceToPoint(camera.position));
    v.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(n);
    v.lookAt(look.reflect(n).add(v.position));
    v.near=camera.near;v.far=camera.far;
    v.projectionMatrix.copy(camera.projectionMatrix);
    v.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    v.updateMatrixWorld();
    u.uStreetProject.value.copy(mirror.bias).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    if(!cropGlazing(sheet,v,u.uStreetProject.value,w,h))return;
    u.uStreetPlane.value.set(n.x,n.y,n.z,facadePlane.constant);
    const prev=renderer.getRenderTarget(),clip=renderer.clippingPlanes,auto=renderer.shadowMap.autoUpdate;
    const hidden=sheet.meshes.filter(m=>m.visible);
    try{
      for(const m of hidden)m.visible=false;
      mirror.plane.copy(facadePlane);mirror.plane.constant-=.14;
      renderer.clippingPlanes=mirror.clipOn;renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(streetTarget);drawReflection(v);
      u.uStreet.value=streetTarget.texture;u.uStreetOn.value=1;
      lastGlass.uniforms=u;lastGlass.time=previous;
      lastGlass.position.copy(player.position);lastGlass.eye.copy(camera.position);
      lastGlass.rotation.copy(camera.quaternion);lastGlass.projection.copy(camera.projectionMatrix);
    }finally{
      for(const m of hidden)m.visible=true;
      mirror.plane.normal.set(0,1,0);renderer.setRenderTarget(prev);
      renderer.clippingPlanes=clip;renderer.shadowMap.autoUpdate=auto;
    }
  }

  let wasGrounded = true, puffTimer = 0;
  let previous = performance.now();
  const forward = new THREE.Vector3(), right = new THREE.Vector3(), direction = new THREE.Vector3(), shift = new THREE.Vector3();
  function frame(now) {
    sizing.apply();
    const dt = Math.min(Math.max((now - previous) / 1000, 0), 0.05);
    previous = now;
    if (world) {
      world.walkSurface?.prepare(player.position);
      let mx = padX, mz = padZ;
      for (const code of keys) if (MOVE_KEYS[code]) { mx += MOVE_KEYS[code][0]; mz += MOVE_KEYS[code][1]; }
      const run = padRun || keys.has('ShiftLeft') || keys.has('ShiftRight'), moving = Boolean(mx || mz);
      if (spawn) {
        const startX=player.position.x, startZ=player.position.z;
        if (jumpRequested && grounded) { velocity = 6.2; grounded = false; }
        jumpRequested = false;
        if (moving) {
          camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
          right.set(-forward.z, 0, forward.x);
          direction.copy(forward).multiplyScalar(mz).addScaledVector(right, mx).normalize();
          heading = Math.atan2(direction.x, direction.z); if (!following) player.rotation.y = heading;
          const distance = (run ? 10 : 4.6) * dt, { x, y, z } = player.position;
          if (free(x + direction.x * distance, z, y)) player.position.x += direction.x * distance;
          if (free(player.position.x, z + direction.z * distance, y)) player.position.z += direction.z * distance;
          // trying to move but not moving at all means stuck: put the player at a nearby place with room
          if (player.position.x === x && player.position.z === z) { if ((stuckTime += dt) > 0.5 && !surface().roomy(x, z, policy)) { const out = surface().nearestFree(x, z, policy); if (out) { player.position.set(out[0], surface().groundAt(out[0], out[1], null), out[1]); } stuckTime = 0; } } else stuckTime = 0;
        }
        const groundY = surface().groundAt(player.position.x, player.position.z, player.position.y);
        if (!grounded) { velocity -= 16 * dt; player.position.y += velocity * dt; if (player.position.y <= groundY) { grounded = true; velocity = 0; } }
        if (grounded) player.position.y += (groundY - player.position.y) * Math.min(1, dt * 18);
        // Underfoot effects: running kicks up particles that suit the ground, landing scatters them in a ring
        const underfoot = () => { const v = surface().classAt(player.position.x, player.position.z), w = world.preset.conditions?.weather; return w === 'snow' ? 'snow' : w === 'rain' ? 'splash' : (v === C.GRASS || v === C.WOOD || v === C.PLAY || v === C.FARM) ? 'grass' : (v === C.LOT || v === C.SAND || v === C.FOOTPATH || v === C.CEMETERY) ? 'dust' : 'road'; };
        if (grounded && !wasGrounded) puffs.userData.emit(underfoot(), player.position.x, player.position.y, player.position.z, 14, [0, 0], 1.5);
        if (grounded && moving && run && (puffTimer -= dt) <= 0) { puffTimer = 0.07; puffs.userData.emit(underfoot(), player.position.x, player.position.y, player.position.z, 2, [direction.x * 10, direction.z * 10]); }
        wasGrounded = grounded;
        animate(!grounded ? 'jump' : moving ? (run ? 'run' : 'walk') : 'idle');
        if (!model) guide.update(dt, Math.hypot(player.position.x-startX,player.position.z-startZ), run, grounded);
      }
      mixer?.update(dt);
      puffs.userData.update(dt);
      if (following && spawn) {
        const r = rig.update({ x: player.position.x, y: player.position.y, z: player.position.z, heading }, dt, { grounded });
        shift.set(r.cameraDelta.x, r.cameraDelta.y, r.cameraDelta.z);
        controls.target.add(shift); camera.position.add(shift);
        player.rotation.y = r.heading; avatar.rotation.set(r.pitch, modelTurn, r.roll, 'YXZ');
        const fov = baseFov + (r.fov - rig.config.baseFov);
        if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
        // if a building comes between the camera and the character, bring the camera in front of it (and back out once clear)
        shift.copy(camera.position).sub(controls.target);
        const now3 = shift.length(), flat = Math.hypot(shift.x, shift.z);
        if (lastDistance < 0 || Math.abs(now3 - lastDistance) > 0.02) wantDistance = now3;       // the user zoomed
        if (flat > 0.5 && shift.y / now3 < 0.75) {                                                // do not pull in when looking down from almost straight above
          const open = clearRun(controls.target.x, controls.target.z, shift.x / flat, shift.z / flat, wantDistance * flat / now3 + 0.5);
          const allowed = Math.max(1.6, (open - 0.4) * now3 / flat), next = Math.min(wantDistance, allowed);
          const eased = next < now3 ? next : now3 + (next - now3) * Math.min(1, dt * 4);
          camera.position.copy(controls.target).addScaledVector(shift, eased / now3);
          lastDistance = eased;
        } else lastDistance = now3;
      }
      world.update(dt, following ? player.position : controls.target, camera.position);
      if(sound?.enabled)sound.tick(dt,spawn?player.position:null,grounded,run,
        moving&&active&&(active===actions.walk||active===actions.run)?active:null,camera);
      if (finishMode !== 'plain') stabiliseSunShadow(world.sun);
      advanceWind(dt); skyDome?.update(camera);
    }
    controls.update();
    if (world) {                                                              // Keep the camera above the ground and the water (when following and when orbiting). Also lift it by what the near clipping plane needs
      const s = surface(), reach = camera.near * 1.3 + 0.6; let floor = -Infinity;
      for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = camera.position.x + ox * reach, z = camera.position.z + oz * reach; floor = Math.max(floor, s.wet.at(x, z) ? s.originalAt(x, z) : s.heightAt(x, z)); }
      floor += 0.45 + camera.near * 0.75;
      if (camera.position.y < floor) {
        camera.position.y = floor;
        if(following)camera.lookAt(controls.target);
      }
    }
    { const d = camera.position.distanceTo(controls.target), near = Math.min(12, Math.max(0.2, d * 0.03)); if (Math.abs(camera.near - near) > near * 0.05) { camera.near = near; camera.updateProjectionMatrix(); } }   // seen from far away, raise the near plane to stop overlapping faces flickering
    lantern.position.set(player.position.x, player.position.y + 2.3, player.position.z);
    if (world) {
      // Background blur: focus at the distance of the character (or of the orbit target in the overview)
      const reach = camera.position.distanceTo(controls.target);
      pipeline.setFocus(blur > 0 ? { distance: reach, range: reach * 0.7 + 1.5, strength: blur * 16 } : null);
      // Light shafts: when the sun is low and in or near the frame
      const dir = world.sunDirection, low = Math.min(1, Math.max(0, (0.55 - dir.y) / 0.35)), c = world.preset.conditions || {};
      sunPoint.copy(camera.position).addScaledVector(dir, 2000).project(camera);
      // Fade the scatter field before the sun leaves the extended view.
      const edge = Math.max(Math.abs(sunPoint.x),Math.abs(sunPoint.y));
      const visibility = sunPoint.z < 1 ? 1 - THREE.MathUtils.smoothstep(edge,1.10,1.60) : 0;
      pipeline.setShafts(sunPoint.x * 0.5 + 0.5, sunPoint.y * 0.5 + 0.5, visibility>0 && world.sun.intensity>0 && world.look === 'sunny' && c.weather !== 'cloudy' ? low * visibility * 0.85 : 0, world.sun.color,
        world.look==='sunny' && c.weather!=='cloudy' && world.sun.intensity>0 ? dir : null);
    }
    const autoWorld = scene3.matrixWorldAutoUpdate;
    lastParent=null;
    drawingCity = true;
    try {
      if (world) {
        world.treeDetail?.select(qualityLock||recording||filmClock!=null?null:camera,mirror.camera);
        reflectStreet();renderMirror();
        // A fresh pavement pass updated all visible nodes. A cached pass
        // leaves the main camera responsible for the frame's transforms.
        if (world.ground?.wetReflection && renderMirror(true)) scene3.matrixWorldAutoUpdate=false;
      }
      panes.begin(world?.glazing);
      pipeline.render(scene3, camera, primeMain ? primeMainStreet : null, world?.sun);
    } finally {
      if(sharingPose){pose.end();sharingPose=false;}
      panes.end();
      lastParent=null;
      contactReady=false;
      drawingCity = false;
      scene3.matrixWorldAutoUpdate = autoWorld;
    }
    if(world?.glazing?.vista&&finishMode==='real'&&!lightOn&&mirror.on&&(!resumeGarden||performance.now()>=resumeGarden))
    { resumeGarden=0;gardenView.prepare(world.glazing.vista,renderer,scene3,camera,player,puffs); }
    // Sample live frames only. Ignore scene warmup, tab switches, fixed-step
    // capture and recording. The player can still lock full quality explicitly.
    if (world && filmClock == null && !qualityLock && !recording && auto.step < .5 && !lightOn &&
        !globalThis.hakoniwaNoAutoLight && document.visibilityState === 'visible') {
      const elapsed = now - auto.last;
      auto.last = now;
      if (elapsed > 0 && elapsed <= 1000) {
        auto.frames++;
        auto.time += elapsed / 1000;
      }
      if (auto.time >= 3) {
        const fps = auto.frames / auto.time;
        auto.frames = 0; auto.time = 0;
        if (auto.skip) auto.skip = false;
        else {
          const next = frameBudgetStep(auto.step, fps, lightOn);
          if (next !== auto.step) {
            auto.step = next; auto.skip = true;
            if (next === .5) {
              world.setLight?.(false, 3072);
              onAutoLight(next, Math.round(fps));
            }
          }
        }
      }
    } else auto.last = now;
    if (recording && now - recording.last >= 32) {
      const { target, context, track, credits } = recording;
      context.drawImage(canvas, 0, 0, target.width, target.height);
      if (credits.length) {
        context.font = '13px system-ui'; context.fillStyle = 'rgba(255,255,255,0.9)';
        context.fillRect(0, target.height - credits.length * 19 - 7, target.width, credits.length * 19 + 7);
        context.fillStyle = '#172d33';
        credits.forEach((c, i) => context.fillText(c, 8, target.height - (credits.length - i - 1) * 19 - 8, target.width - 16));
      }
      track.requestFrame(); recording.last = now;
    }
  }
  renderer.setAnimationLoop(frame);
  // Advance exactly `ms` and draw one frame, with the normal loop stopped. For filming frame by frame (smooth video however slow the machine is).
  let filmClock = null;
  function stepFrame(ms = 1000 / 30) { if (filmClock == null) { renderer.setAnimationLoop(null); filmClock = previous; } filmClock += ms; frame(filmClock); }

  const auto = { step: 0, frames: 0, time: 0, last: 0, good: 0, skip: true };
  // goTo(x, z): put the character down at a place in the town (east x, south z, as the bottom bar shows them). up: start from that height, so that one lands
  // on a deck or a platform there instead of on the ground beneath it.
  function goTo(x, z, up = null) { if (!world || !Number.isFinite(x) || !Number.isFinite(z)) return false; const half = world.scene.size / 2 - 1; x = Math.max(-half, Math.min(half, x)); z = Math.max(-half, Math.min(half, z));
    let at = [x, z]; if (!surface().canWalk(x, z, surface().groundAt(x, z, up), policy)) { const out = surface().nearestFree(x, z, policy); if (!out) return false; at = out; }
    if (!model) guide.reset();
    approach=null; spawn=at; player.visible=true; wasGrounded=true; sound?.reset(world);
    player.position.set(at[0], surface().groundAt(at[0], at[1], up), at[1]); velocity = 0; grounded = true; setCamera('follow'); return true; }
  // face(dx, dz): turn the character to look that way (dx to the east, dz to the south). The camera is left where it is.
  function face(dx, dz) { if (!Number.isFinite(dx) || !Number.isFinite(dz) || !(dx || dz)) return false; heading = Math.atan2(dx, dz); player.rotation.y = heading;
    rig.reset({ x: player.position.x, y: player.position.y, z: player.position.z, heading }); return true; }
  const api = { sound, walkInput, requestJump, renderer, camera, controls, pipeline, player, canvas, setWorld, goTo, visitEntrance, face,
    setQualityLock(on) {
      qualityLock = !!on;
      Object.assign(auto, { step: 0, frames: 0, time: 0, good: 0, skip: true, last: performance.now() });
      api.setLight(false);
    },
    setLight(on) { lightOn = !!on && !qualityLock; if(lightOn)gardenView.invalidate(true); sizing.request(); world?.setLight?.(lightOn); }, setCamera, resetPosition, loadAvatar, turnAvatar, exportGLB, takePhoto, loadModels, startRecording, setFinish, stepFrame, keys, setBackdrop(on) { backdropOn = on; world?.setBackdrop?.(on); }, setOutline(amount) { pipeline.setOutline(amount); }, setReflections(on) { mirror.on = on; if(!on)gardenView.invalidate(true); }, setBlur(amount) { blur = amount; }, setFov(deg) { baseFov = deg; if (!following) { camera.fov = deg; camera.updateProjectionMatrix(); } }, previewTime(hour,next) { if (world) {
      // A continuous drag should not capture another garden every frame.
      if(world.glazing?.vista){gardenView.invalidate();resumeGarden=performance.now()+220;}
      renderer.toneMappingExposure=world.previewTime(hour,next);
      if(next) {
        const weather=next.conditions.weather;
        paintSky(next.mood.night?'night':weather==='snow'||weather==='rain'?weather:'sunny');
        world.fog.density=next.mood.fogDensity*fogFactor();
      } else skyDome?.pointAt(world.sunDirection,world.sun.intensity>0,world.skyTint.moon);
    } },
    relight(next) {
      if(!world?.relight(next))return false;
      resumeGarden=0;gardenView.invalidate();
      renderer.toneMappingExposure=world.exposure;
      world.fog.density=world.fogDensity*fogFactor();
      wetView.u=lastGlass.uniforms=null;
      if(skyDome){
        paintSky(world.look);
        scene3.environment=skyDome.rebake();
      }
      fill.update(world);
      auto.skip=true;
      return true;
    },
    setPolicy(next) { policy = next; if (world && !surface().canWalk(player.position.x, player.position.z, player.position.y, policy)) { const out = surface().nearestFree(player.position.x, player.position.z, policy); if (out) player.position.set(out[0], surface().groundAt(out[0], out[1], null), out[1]); else resetPosition(); } },
    gpu, get world() { return world; }, get following() { return following; }, get recording() { return recording; }, renderOnce: () => frame(performance.now()) };
  return api;
}
