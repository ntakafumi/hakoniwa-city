// Ported from TakaBounce Campus 3D v8 (render/follow-rig.mjs, view-interpolation.mjs). (c) 2026 Takafumi Nakanishi, MIT.
// How the camera and the hero's body respond to motion. Pure math, no Three.js.
const damp = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-rate * dt));
const shortestAngle = (from, to) => { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export const RIG = {
  headingRate: 16,        // 1/s, how quickly the body turns to face travel direction
  groundFollowRate: 12,   // 1/s, camera height follows the floor quickly
  airFollowRate: 3.2,     // 1/s, and lazily while airborne, so a jump reads as a jump
  airWindow: 1.1,         // world units the hero may leave the camera's height before it keeps up
  baseFov: 42,
  runFovKick: 4.5,        // degrees added at full run speed
  fovRate: 3.5,
  runSpeed: 6,
  pitchPerAccel: 0.0042,  // rad per unit/s^2 of forward acceleration
  maxPitch: 0.13,
  runPitch: 0.035,        // constant forward lean at full run
  rollPerTurn: 0.022,     // rad per rad/s of turning, scaled by speed
  maxRoll: 0.15,
  leanRate: 9,
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createFollowRig(options = {}) {
  const c = { ...RIG, ...options };
  let s = null;

  function reset(view) {
    s = { x: view.x, y: view.y, z: view.z, cameraY: view.y, heading: view.heading, speed: 0, rawSpeed: 0, pitch: 0, roll: 0, fov: c.baseFov };
  }

  function update(view, dt, state = {}) {
    // A long frame or a respawn moves the hero a long way in one go. The smoothing starts afresh,
    // but the camera must still travel the whole distance, otherwise it is left behind for good.
    const from = s && Math.hypot(view.x - s.x, view.y - s.y, view.z - s.z) > 1.5 ? { x: s.x, z: s.z, cameraY: s.cameraY } : null;
    if (!s || from) reset(view);
    const grounded = state.grounded !== false;
    const dx = view.x - (from ? from.x : s.x), dz = view.z - (from ? from.z : s.z);

    // Camera height: track the floor, lag behind jumps, never lose the hero.
    const before = from ? from.cameraY : s.cameraY;
    s.cameraY = damp(s.cameraY, view.y, grounded ? c.groundFollowRate : c.airFollowRate, dt);
    s.cameraY = clamp(s.cameraY, view.y - c.airWindow, view.y + c.airWindow);
    const cameraDelta = { x: dx, y: s.cameraY - before, z: dz };

    let pitch = 0, roll = 0, fovTarget = c.baseFov;
    const previousHeading = s.heading;
    s.heading += shortestAngle(s.heading, view.heading) * (1 - Math.exp(-c.headingRate * dt));
    if (dt > 1e-5) {
      const speed = from ? 0 : Math.hypot(dx, dz) / dt;                 // a jump in position is not a burst of speed
      const forwardAccel = (speed - s.rawSpeed) / dt;
      const turnRate = shortestAngle(previousHeading, s.heading) / dt;
      const speedShare = clamp(speed / c.runSpeed, 0, 1);
      if (state.lean !== false && grounded) {
        pitch = clamp(forwardAccel * c.pitchPerAccel, -c.maxPitch, c.maxPitch) + c.runPitch * speedShare * speedShare;
        roll = clamp(-turnRate * c.rollPerTurn * speedShare, -c.maxRoll, c.maxRoll);
      }
      fovTarget = c.baseFov + c.runFovKick * clamp((speed - 3.2) / (c.runSpeed - 3.2), 0, 1);
      s.rawSpeed = speed;
      s.speed = damp(s.speed, speed, 14, dt);
    }
    s.pitch = damp(s.pitch, pitch, c.leanRate, dt);
    s.roll = damp(s.roll, roll, c.leanRate, dt);
    s.fov = damp(s.fov, fovTarget, c.fovRate, dt);
    s.x = view.x; s.y = view.y; s.z = view.z;
    return { cameraDelta, heading: s.heading, pitch: s.pitch, roll: s.roll, fov: s.fov };
  }

  return { reset, update, get state() { return s; }, config: c };
}
