import { mineralGrain } from './mineral-grain.js';
import {barkRelief} from './bark-relief.js';
// Procedural textures. No image files; everything is drawn with Canvas 2D.
// A facade is a tile of "one bay × one floor", repeated along the wall and up the floors.
import { granite } from './landmarks/mineral.js';
import { lettering } from './shop-signs.js';
import { paintLanternInscription } from './style/lantern-lettering.js';
import * as THREE from 'three';
import { rng } from './geo.js';

export function shade(hex, factor) {
  const c = new THREE.Color(hex);
  if (factor >= 0) c.lerp(new THREE.Color('#ffffff'), factor); else c.lerp(new THREE.Color('#000000'), -factor);
  return '#' + c.getHexString();
}

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function luminance(hex) { const k = new THREE.Color(hex); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b; }

export function toTexture(c, { repeat = true, flipY = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = flipY;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}

// The slight unevenness of a painted or plastered wall: many fine flecks (small enough not to read as squares from the street) over a few broad, faint
// patches where the surface is a touch lighter or darker.
function speckle(ctx, w, h, random, amount = 0.05, count = 220) {
  for (let i = 0; i < 5; i++) { const x = random() * w, y = random() * h, r = (0.12 + random() * 0.22) * w, g = ctx.createRadialGradient(x, y, 1, x, y, r), dark = random() < 0.5;
    g.addColorStop(0, dark ? `rgba(0,0,0,${amount * 0.55})` : `rgba(255,255,255,${amount * 0.55})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < count * 3; i++) {
    ctx.fillStyle = random() < 0.5 ? `rgba(0,0,0,${random() * amount * 0.8})` : `rgba(255,255,255,${random() * amount * 0.8})`;
    ctx.fillRect(random() * w, random() * h, 0.5 + random() * 1.1, 0.5 + random() * 1.1);
  }
}

// Record of the wall's relief. Grey level is how far it stands out (lighter is nearer). Glass is drawn as a recessed dark tone and is also used for night lights and reflections.
let relief = null;
const raise = (x, y, w, h, level) => { if (relief) { relief.fillStyle = level; relief.fillRect(x, y, w, h); } };
const GLASS = '#303030', FRAME = '#c8c8c8', SILL = '#f0f0f0';
let interior = null;                                                   // random numbers to vary what is inside each window (curtains and so on) per bay
function glass(ctx, x, y, w, h, tone = '#5d7f93') {
  raise(x, y, w, h, GLASS);
  const look = interior && w < 120 ? interior() : 1, fold = interior ? interior() : 0;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, shade(tone, 0.25)); g.addColorStop(1, shade(tone, -0.25));
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.55, y); ctx.lineTo(x, y + h * 0.6); ctx.fill();
  if (look < 0.28) {                                                   // curtains drawn to both sides
    const cw = w * (0.16 + fold * 0.14), color = ['#efe7d6', '#e6ded0', '#d9e2e4', '#eadfd9'][Math.floor(fold * 3.99)];
    for (const cx of [x, x + w - cw]) { ctx.fillStyle = color; ctx.globalAlpha = 0.9; ctx.fillRect(cx, y, cw, h); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(0,0,0,0.10)'; for (let k = 1; k < 4; k++) ctx.fillRect(cx + cw * k / 4, y, 1, h); }
  } else if (look < 0.46) { ctx.fillStyle = `rgba(245,243,236,${0.45 + fold * 0.3})`; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let k = 1; k < 8; k++) ctx.fillRect(x + w * k / 8, y, 1, h); }   // lace curtain
  else if (look < 0.58) { const drop = h * (0.35 + fold * 0.6); ctx.fillStyle = 'rgba(228,226,218,0.9)'; ctx.fillRect(x, y, w, drop); ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let yy = y + 3; yy < y + drop; yy += 4) ctx.fillRect(x, yy, w, 1); }   // blinds
  else if (look < 0.72) { ctx.fillStyle = `rgba(10,16,22,${0.2 + fold * 0.25})`; ctx.fillRect(x, y, w, h); }          // dark room
}

function windowBox(ctx, x, y, w, h, { frame = '#f2f0ea', tone, bars = 1, sill = true } = {}) {
  raise(x - 3, y - 3, w + 6, h + 6, FRAME); if (sill) raise(x - 5, y + h + 2, w + 10, 4, SILL);
  ctx.fillStyle = shade(frame, -0.35); ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = frame; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  glass(ctx, x, y, w, h, tone);
  ctx.fillStyle = frame;
  for (let i = 1; i <= bars; i++) ctx.fillRect(x + w * i / (bars + 1) - 1, y, 2, h);
  if (sill) { ctx.fillStyle = shade(frame, -0.15); ctx.fillRect(x - 5, y + h + 2, w + 10, 4); }
}

// --- Facade tiles -----------------------------------------------------------
// part: 'upper' (first floor and above) / 'ground' (an ordinary ground-floor bay) / 'door' (the ground-floor entrance bay)
// Window shapes on a house wall, in tile pixels (a tile is 128 across). buildings.js reads the same table to put sills and hoods in the right place.
export const HOUSE_WINDOWS = {
  upper: [{ x: 34, y: 30, w: 60, h: 50, bars: 1 }, { x: 20, y: 30, w: 88, h: 52, bars: 2 }, { x: 48, y: 36, w: 32, h: 32, bars: 0, tone: '#9db4bd' }, { x: 26, y: 30, w: 54, h: 50, bars: 1, shutter: true }],
  ground: [{ x: 34, y: 36, w: 60, h: 50, bars: 1 }, { x: 20, y: 34, w: 88, h: 84, bars: 1 }, { x: 50, y: 42, w: 28, h: 26, bars: 0, tone: '#9db4bd' }, { x: 24, y: 36, w: 78, h: 50, bars: 2 }],
};
const EXTRA_PARTS = new Set(['blank', 'small', 'wide', 'pair', 'slit', 'sdoor']);   // bays that any style of building can have (see buildings.js)
const FACADES = {
  house(ctx, S, wall, part, random, q = 0) {
    const f = finishNow, lower = f === 'two' && part !== 'upper';
    if (lower) wall = mix(shade(wall, -0.3), '#6b5140', 0.45);                     // a ground floor in darker boards under a plastered upper floor
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    speckle(ctx, S, S, random, 0.045);
    if (f === 'siding' || lower) for (let y = 0; y < S; y += 8) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, y, S, 1); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, y + 1, S, 1); }
    else if (f === 'panel') for (let x = 0; x < S; x += 8) { ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(x, 0, 1, S); ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(x + 1, 0, 1, S); }
    else if (f === 'tile') for (let y = 0, row = 0; y < S; y += 8, row++) { ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(0, y, S, 1); for (let x = (row % 2) * 8; x < S; x += 16) { ctx.fillRect(x, y, 1, 8); if (random() < 0.3) { ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.07)'; ctx.fillRect(x + 1, y + 1, 15, 7); ctx.fillStyle = 'rgba(0,0,0,0.15)'; } } }
    ctx.fillStyle = shade(wall, -0.12); ctx.fillRect(0, S - 5, S, 5);
    if (f === 'two' && part === 'upper') { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, S - 3, S, 3); }
    if (part === 'door') {
      ctx.fillStyle = shade(wall, -0.25); ctx.fillRect(40, 22, 48, 106);
      ctx.fillStyle = '#5a4636'; ctx.fillRect(44, 26, 40, 102);
      ctx.fillStyle = '#6d5644'; ctx.fillRect(48, 32, 14, 90); ctx.fillRect(66, 32, 14, 90);
      ctx.fillStyle = '#d8c98a'; ctx.fillRect(77, 78, 4, 9);
      ctx.fillStyle = '#f5edd0'; ctx.fillRect(94, 30, 8, 10);
    } else {
      // Four different windows, one per bay of the 2×2 block, so a wall is not the same window repeated: an ordinary one, a wide one,
      // a small one (bathroom or stair), and one with a shutter box beside it. On the ground floor the wide one reaches the floor.
      const v = HOUSE_WINDOWS[part === 'upper' ? 'upper' : 'ground'][q & 3], frame = random() < 0.5 ? '#ecebe6' : '#3d3f41';
      windowBox(ctx, v.x, v.y, v.w, v.h, { bars: v.bars, frame, tone: v.tone, sill: v.h < 70 });
      if (v.shutter) { raise(v.x + v.w + 5, v.y - 3, 20, v.h + 6, FRAME); ctx.fillStyle = shade(wall, -0.16); ctx.fillRect(v.x + v.w + 5, v.y - 3, 20, v.h + 6); ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let yy = v.y; yy < v.y + v.h; yy += 5) ctx.fillRect(v.x + v.w + 6, yy, 18, 1); }
    }
  },
  townhouse(ctx, S, wall, part, random) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 8) { ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(x, 0, 1, S); }
    if (part === 'upper') {
      ctx.fillStyle = '#e7e0cf'; ctx.fillRect(0, 0, S, 26);                       // plastered upper wall
      ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(14, 44, 100, 46);
      glass(ctx, 16, 46, 96, 42, '#4d5a5e');
      ctx.fillStyle = shade(wall, -0.15); for (let x = 18; x < 112; x += 7) ctx.fillRect(x, 46, 3, 42);   // slatted window in the mushiko style
      ctx.fillStyle = shade(wall, -0.35); ctx.fillRect(0, S - 6, S, 6);
    } else if (part === 'door') {
      ctx.fillStyle = '#2f2823'; ctx.fillRect(22, 14, 84, 114);
      ctx.fillStyle = shade(wall, 0.12); for (let x = 26; x < 104; x += 6) ctx.fillRect(x, 18, 2, 110);
      ctx.fillStyle = ['#2f4f73', '#7b2f2a', '#3a5a45', '#e9e2cf'][Math.floor(random() * 4)];              // noren curtain
      ctx.fillRect(26, 14, 76, 34);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(51, 14, 1, 34); ctx.fillRect(77, 14, 1, 34);
    } else {
      ctx.fillStyle = '#2b2622'; ctx.fillRect(8, 16, 112, 84);                    // fine wooden lattice
      ctx.fillStyle = shade(wall, 0.08); for (let x = 10; x < 120; x += 5) ctx.fillRect(x, 16, 2, 84);
      ctx.fillStyle = shade(wall, -0.2); ctx.fillRect(8, 56, 112, 3);
      ctx.fillStyle = '#8f8a80'; ctx.fillRect(0, 108, S, 20);                     // stone base
    }
  },
  shop(ctx, S, wall, part, random) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    speckle(ctx, S, S, random, 0.04);
    if (part === 'upper') { windowBox(ctx, 22, 34, 84, 54, { bars: 2, frame: '#4a4d50' }); ctx.fillStyle = shade(wall, -0.1); ctx.fillRect(0, S - 4, S, 4); return; }
    const frame = '#3a3d40';
    ctx.fillStyle = frame; ctx.fillRect(4, 20, 120, 108);
    const glow = ctx.createLinearGradient(0, 24, 0, 120);
    glow.addColorStop(0, '#f1dfae'); glow.addColorStop(0.45, '#8e8a78'); glow.addColorStop(1, '#3f4a50');
    ctx.fillStyle = glow; ctx.fillRect(8, 24, 112, 92);
    raise(4, 20, 120, 108, FRAME); raise(8, 24, 112, 92, GLASS);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.moveTo(8, 24); ctx.lineTo(70, 24); ctx.lineTo(8, 90); ctx.fill();
    ctx.fillStyle = frame;
    if (part === 'door') { ctx.fillRect(62, 24, 4, 104); ctx.fillRect(8, 24, 4, 104); ctx.fillRect(116, 24, 4, 104); ctx.fillStyle = '#c9c4b4'; ctx.fillRect(56, 74, 3, 16); ctx.fillRect(69, 74, 3, 16); }
    else { ctx.fillRect(62, 24, 3, 92); for (let i = 0; i < 5; i++) { ctx.fillStyle = ['#c9573f', '#e3c765', '#6f9a6b', '#e9e4d6', '#58798f'][Math.floor(random() * 5)]; ctx.fillRect(14 + i * 21, 92 - random() * 14, 15, 24); } ctx.fillStyle = shade(wall, -0.2); ctx.fillRect(4, 116, 120, 12); }
  },
  apartment(ctx, S, wall, part, random) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    speckle(ctx, S, S, random, 0.035);
    ctx.fillStyle = shade(wall, -0.12); ctx.fillRect(0, 0, 2, S); ctx.fillRect(0, S - 4, S, 4);
    if (part === 'door') {
      ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(18, 16, 92, 112);
      glass(ctx, 24, 22, 80, 106, '#6c8b99');
      ctx.fillStyle = '#d7d9d9'; ctx.fillRect(62, 22, 4, 106); ctx.fillRect(24, 60, 80, 3);
    } else windowBox(ctx, 22, 26, 84, 78, { bars: 1, frame: '#d9dbdb', sill: false });
  },
  office(ctx, S, wall, part, random) {
    if (part !== 'upper') return FACADES.shop(ctx, S, wall, part, random);
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    speckle(ctx, S, S, random, 0.03);
    // Office buildings are not all ribbon windows. Each building is one of five kinds of front.
    const f = finishNow, tint = ['#5f8296', '#4f7186', '#6c8a8f', '#46627a', '#7391a0'][Math.floor(random() * 5)];
    if (f === 'punched') {                                           // separate windows in a tiled wall
      for (let y = 0; y < S; y += 8) { ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(0, y, S, 1); } for (let x = 0; x < S; x += 16) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(x, 0, 1, S); }
      windowBox(ctx, 12, 30, 44, 60, { bars: 1, frame: '#c9cccd', tone: tint }); windowBox(ctx, 72, 30, 44, 60, { bars: 1, frame: '#c9cccd', tone: tint }); return;
    }
    if (f === 'piers') {                                             // tall narrow windows between upright piers
      for (const x of [8, 48, 88]) { glass(ctx, x, 14, 30, 100, tint); ctx.fillStyle = '#2f3437'; ctx.fillRect(x, 62, 30, 2); raise(x, 14, 30, 100, GLASS); }
      ctx.fillStyle = shade(wall, -0.18); for (const x of [0, 40, 80, 120]) ctx.fillRect(x, 0, 8, S); ctx.fillStyle = shade(wall, 0.1); for (const x of [0, 40, 80, 120]) ctx.fillRect(x + 1, 0, 2, S); return;
    }
    if (f === 'curtain') {                                           // all glass: a dark spandrel band at each floor and thin mullions
      glass(ctx, 0, 0, S, S, tint); ctx.fillStyle = shade(tint, -0.45); ctx.fillRect(0, S - 30, S, 30); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, S - 30, S, 2);
      ctx.fillStyle = '#cfd4d6'; for (const x of [0, 32, 64, 96]) ctx.fillRect(x, 0, 2, S); ctx.fillRect(0, S - 31, S, 1.5);
      if (random() < 0.5) { ctx.fillStyle = 'rgba(255,244,214,0.28)'; ctx.fillRect(34, 0, 30, S - 31); } return;
    }
    if (f === 'deep') {                                              // windows set back behind a heavy concrete grid
      glass(ctx, 10, 22, 108, 78, tint); ctx.fillStyle = '#2f3437'; ctx.fillRect(62, 22, 3, 78); ctx.fillRect(10, 58, 108, 2);
      const g = ctx.createLinearGradient(0, 22, 0, 40); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(10, 22, 108, 18);
      ctx.fillStyle = shade(wall, 0.08); ctx.fillRect(0, 100, S, 4); ctx.fillStyle = shade(wall, -0.2); ctx.fillRect(0, 18, S, 4); ctx.fillRect(0, 0, 10, S); ctx.fillRect(118, 0, 10, S); raise(10, 22, 108, 78, GLASS); return;
    }
    glass(ctx, 0, 30, S, 62, tint);
    ctx.fillStyle = shade(wall, -0.25); ctx.fillRect(0, 28, S, 3); ctx.fillRect(0, 91, S, 3);
    ctx.fillStyle = '#d5d9da'; for (const x of [0, 42, 84, 125]) ctx.fillRect(x, 31, 3, 60);
    if (random() < 0.5) { ctx.fillStyle = 'rgba(255,244,214,0.35)'; ctx.fillRect(45, 31, 39, 60); }
  },
  tower(ctx, S, wall, part, random) {
    const f = finishNow;
    if (f === 'stone' && part !== 'door') {                          // a tower faced in stone, with paired windows
      const st = mix(wall, '#cfc8b8', 0.75); ctx.fillStyle = st; ctx.fillRect(0, 0, S, S); speckle(ctx, S, S, random, 0.03);
      for (const x of [10, 70]) { glass(ctx, x, 20, 48, 78, wall); raise(x, 20, 48, 78, GLASS); ctx.fillStyle = '#3a3f42'; ctx.fillRect(x + 23, 20, 2, 78); }
      ctx.fillStyle = shade(st, -0.16); ctx.fillRect(0, 104, S, 3); ctx.fillRect(62, 0, 4, S); return;
    }
    if (f === 'masonry' && part !== 'door') {                        // a wall of dressed stone, mostly wall: one tall window to a bay, deep in its reveal, under a lintel and over a sill
      const st = mix(wall, '#d2cab9', 0.8); ctx.fillStyle = st; ctx.fillRect(0, 0, S, S); speckle(ctx, S, S, random, 0.04);
      for (let y = 0; y < S; y += 16) { ctx.fillStyle = 'rgba(70,62,50,0.09)'; ctx.fillRect(0, y, S, 2); const off = (y / 16) % 2 ? 0 : 20; for (let x = off; x < S; x += 40) ctx.fillRect(x, y, 1, 16); }     // the courses and joints
      for (let i = 0; i < 10; i++) { ctx.fillStyle = random() < 0.5 ? 'rgba(255,250,235,0.07)' : 'rgba(60,50,40,0.06)'; ctx.fillRect(Math.floor(random() * 4) * 40 - 20, Math.floor(random() * 8) * 16, 40, 16); }
      const x = 46, w = 36, y = 22, h = 78; ctx.fillStyle = 'rgba(40,34,28,0.5)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); glass(ctx, x, y, w, h, '#6f7f8a'); raise(x, y, w, h, GLASS);
      ctx.fillStyle = '#2f3336'; ctx.fillRect(x + w / 2 - 1, y, 2, h); { const g = ctx.createLinearGradient(0, y, 0, y + 12); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, 12); }    // no fine level lines: at a distance they shimmer
      ctx.fillStyle = shade(st, 0.08); ctx.fillRect(x - 8, y - 10, w + 16, 7); ctx.fillRect(x - 6, y + h + 3, w + 12, 5); return;
    }
    if (f === 'granite' && part !== 'door') {                        // pale granite piers; between them upright strips of dark granite with the windows set in them
      const lt = mix(wall, '#d6d0c2', 0.8), dk = '#6d6964'; ctx.fillStyle = lt; ctx.fillRect(0, 0, S, S); speckle(ctx, S, S, random, 0.035);
      for (const x of [9, 69]) { ctx.fillStyle = dk; ctx.fillRect(x, 0, 50, S); ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 40; i++) ctx.fillRect(x + random() * 50, random() * S, 1.5, 1.5);
        glass(ctx, x + 6, 12, 38, 70, '#7f8f9a'); raise(x + 6, 12, 38, 70, GLASS); ctx.fillStyle = '#34383b'; ctx.fillRect(x + 24, 12, 2, 70);
        ctx.fillStyle = lt; ctx.fillRect(x, 92, 50, 5); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, 97, 50, 2); ctx.fillRect(x, 0, 1.5, S); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 48.5, 0, 1.5, S); }
      ctx.fillStyle = shade(lt, -0.1); ctx.fillRect(0, S - 2, S, 2); return;
    }
    if (f === 'bands' && part !== 'door') {                          // glass in strong horizontal bands
      glass(ctx, 0, 0, S, 78, wall); ctx.fillStyle = mix(wall, '#e4e6e6', 0.8); ctx.fillRect(0, 78, S, 50); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 78, S, 2); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 124, S, 4);
      ctx.fillStyle = '#3a3f42'; for (const x of [0, 43, 86]) ctx.fillRect(x, 0, 2, 78); return;
    }
    if (f === 'fins' && part !== 'door') {                           // dark glass behind bright upright fins
      glass(ctx, 0, 0, S, S, shade(wall, -0.3)); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(0, S - 8, S, 8);
      for (const x of [0, 21, 43, 64, 85, 107]) { ctx.fillStyle = '#e6e8e8'; ctx.fillRect(x, 0, 5, S); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 5, 0, 2, S); } return;
    }
    glass(ctx, 0, 0, S, S, wall);
    ctx.fillStyle = shade(wall, -0.35); ctx.fillRect(0, S - 22, S, 22);
    ctx.fillStyle = shade(wall, 0.45); ctx.fillRect(0, 0, 3, S); ctx.fillRect(62, 0, 2, S); ctx.fillRect(0, S - 24, S, 2);
    if (part === 'door') { ctx.fillStyle = '#2d3336'; ctx.fillRect(30, 30, 68, 98); glass(ctx, 34, 34, 60, 94, '#7b98a6'); }
  },
  public(ctx, S, wall, part, random) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    speckle(ctx, S, S, random, 0.03);
    ctx.fillStyle = shade(wall, -0.14); ctx.fillRect(0, 0, S, 6); ctx.fillRect(0, 0, 3, S);
    if (part === 'door') { ctx.fillStyle = '#44484a'; ctx.fillRect(26, 24, 76, 104); glass(ctx, 30, 28, 68, 100, '#6f8f9d'); ctx.fillStyle = '#44484a'; ctx.fillRect(62, 28, 4, 100); }
    else { windowBox(ctx, 12, 34, 46, 56, { bars: 1 }); windowBox(ctx, 70, 34, 46, 56, { bars: 1 }); }
  },
  warehouse(ctx, S, wall, part, random) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 6) { ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(x, 0, 2, S); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x + 3, 0, 1, S); }
    if (part === 'door') { ctx.fillStyle = '#6f7577'; ctx.fillRect(14, 30, 100, 98); for (let y = 34; y < 128; y += 8) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(14, y, 100, 2); } }
    else if (part === 'upper' && random() < 0.6) windowBox(ctx, 40, 24, 48, 26, { bars: 2, frame: '#55595b', sill: false });
  },
  temple(ctx, S, wall, part, random, post = '#4a3a2e') {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    speckle(ctx, S, S, random, 0.03);
    ctx.fillStyle = post; ctx.fillRect(0, 0, 9, S); ctx.fillRect(S - 9, 0, 9, S); ctx.fillRect(0, 0, S, 10); ctx.fillRect(0, 84, S, 7);
    if (part === 'door') { ctx.fillStyle = shade(post, -0.2); ctx.fillRect(16, 14, 96, 114); ctx.fillStyle = shade(post, 0.25); for (let x = 20; x < 110; x += 9) ctx.fillRect(x, 16, 3, 110); ctx.fillRect(16, 66, 96, 3); }
    else { ctx.fillStyle = shade(post, 0.1); ctx.fillRect(9, 91, S - 18, 37); for (let x = 14; x < 116; x += 10) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x, 91, 2, 37); } }
  },
  shrine(ctx, S, wall, part, random) { FACADES.temple(ctx, S, wall, part, random, '#b8402f'); },
  shed(ctx, S, wall, part, random) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 8) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, 0, 2, S); }
    speckle(ctx, S, S, random, 0.08);
    if (part === 'door') { ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(34, 30, 60, 98); ctx.fillStyle = shade(wall, -0.15); ctx.fillRect(38, 34, 52, 94); }
  },
};

let finishNow = '';
const RELIEF = new Map();
const FACADE_SHARED = new Map();
// A wall picture does not depend on the wall colour either, if it is kept as two parts: what stays the same whatever the colour (frames, glass, doors: in
// r, g, b) and how much of the wall colour shows at each point (in alpha). The shader puts them together: picture = rgb + alpha × wall colour. This is found by
// painting the wall once in white and once in black. So walls of one kind share one picture however many colours they come in (each colour used to carry
// its own: about half a gigabyte in a town).
export function facadeTexture(style, wallColour, part, seed, finish = '') {
  const variant = seed % 2, sk = `${style}|${part}|${finish}|${variant}`;
  if (FACADE_SHARED.has(sk)) return FACADE_SHARED.get(sk);
  seed = sk.length * 7 + variant * 13 + 5;
  finishNow = finish;
  // A 2×2 block of bays is drawn in one picture. Walls and frames are the same; only what is inside the windows (curtains etc.) and the grime differ per bay
  const S = 128, R = 256, mask = canvas(R), heightCanvas = canvas(R), scratch = canvas(R);
  const paint = (wall, reliefCanvas) => {
  const c = canvas(R * 2), ctx = c.getContext('2d');
  relief = reliefCanvas.getContext('2d'); relief.fillStyle = '#808080'; relief.fillRect(0, 0, R, R);
  const weather = rng(seed * 3 + 1);
  for (let q = 0; q < 4; q++) {
    const qx = q & 1, qy = q >> 1;
    ctx.save(); ctx.setTransform(2, 0, 0, 2, qx * R, qy * R); ctx.beginPath(); ctx.rect(0, 0, S, S); ctx.clip();
    relief.setTransform(1, 0, 0, 1, qx * S, qy * S);
    interior = rng(seed * 7 + q * 131 + 1);
    if (EXTRA_PARTS.has(part)) {                           // a wall with no window in this bay, or only a small one (see buildings.js)
      const random = rng(seed + q * 17), f = finishNow;
      ctx.fillStyle = wall; ctx.fillRect(0, 0, S, S); speckle(ctx, S, S, random, 0.045);
      if (style === 'house' && (f === 'siding' || f === 'two')) for (let y = 0; y < S; y += 8) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, y, S, 1); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, y + 1, S, 1); }
      else if (style === 'house' && f === 'panel') for (let x = 0; x < S; x += 8) { ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(x, 0, 1, S); ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(x + 1, 0, 1, S); }
      else if (style !== 'house' && style !== 'townhouse') { ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(0, 0, S, 1.5); ctx.fillRect(0, 0, 1.5, S); ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, 2, S, 1); }   // panel joints
      { const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(40,36,30,0.10)'); g.addColorStop(0.35, 'rgba(40,36,30,0)'); ctx.fillStyle = g; ctx.fillRect(20 + random() * 60, 0, 6 + random() * 14, S); }   // a rain streak
      const frame = style === 'house' || style === 'townhouse' ? '#ecebe6' : ['#c9cccd', '#3d4043', '#e4e2dc'][seed % 3];
      if (part === 'small') windowBox(ctx, 46, 40, 36, 34, { bars: 0, frame, tone: '#9db4bd' });
      else if (part === 'wide') windowBox(ctx, 10, 26, 108, 70, { bars: 2, frame });                                       // one big window
      else if (part === 'pair') { windowBox(ctx, 16, 30, 38, 64, { bars: 0, frame }); windowBox(ctx, 74, 30, 38, 64, { bars: 0, frame }); }   // two narrow ones
      else if (part === 'slit') { windowBox(ctx, 54, 14, 20, 100, { bars: 0, frame, sill: false, tone: '#8fa7b3' }); ctx.fillStyle = shade(frame, -0.3); ctx.fillRect(54, 62, 20, 2); }   // a tall slit (a stair)
      else if (part === 'sdoor') {                                                                                         // a plain steel door: the back way in, or the emergency exit
        const col = ['#aab1b6', '#d6d0bf', '#9a8672', '#8799a6', '#bcc3b9'][(seed + q) % 5];
        ctx.fillStyle = shade(col, -0.35); ctx.fillRect(37, 25, 54, 103); ctx.fillStyle = col; ctx.fillRect(40, 28, 48, 100);
        ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(40, 28, 48, 2); ctx.fillRect(40, 28, 2, 100); ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(86, 28, 2, 100);
        ctx.fillStyle = shade(col, -0.18); for (let y = 100; y < 120; y += 4) ctx.fillRect(48, y, 32, 2);                 // louvre low in the door
        ctx.fillStyle = shade(col, -0.25); ctx.fillRect(40, 122, 48, 6);                                                   // kick plate
        ctx.fillStyle = 'rgba(40,36,30,0.25)'; ctx.fillRect(34, 124, 60, 4);
      }
    } else (FACADES[style] || FACADES.house)(ctx, S, wall, part, rng(seed), q);
    if (style === 'apartment' || style === 'office' || style === 'public') { ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.fillRect(0, 0, S, 1.2); }   // joints between floors
    for (let i = 0; i < 4; i++) {                                         // uneven rain stains and sun fading
      const bx = weather() * S, by = weather() * S, br = 20 + weather() * 40, g = ctx.createRadialGradient(bx, by, 2, bx, by, br), dark = weather() < 0.6;
      g.addColorStop(0, dark ? 'rgba(70,62,50,0.10)' : 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    }
    // Grime: splash marks at the foot of the ground floor, and streaks under windows on every floor
    if (part !== 'upper') { const g = ctx.createLinearGradient(0, S - 26, 0, S); g.addColorStop(0, 'rgba(60,52,40,0)'); g.addColorStop(1, 'rgba(60,52,40,0.30)'); ctx.fillStyle = g; ctx.fillRect(0, S - 26, S, 26); }
    for (let i = 0; i < 7; i++) { const x = weather() * S, y = weather() * S * 0.6, len = 14 + weather() * 40, g = ctx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(50,45,38,${0.05 + weather() * 0.09})`); g.addColorStop(1, 'rgba(50,45,38,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 1.5 + weather() * 3, len); }
    ctx.restore();
  }
  interior = null;
  relief.setTransform(1, 0, 0, 1, 0, 0);
  return c;
  };
  const white = paint('#ffffff', scratch), black = paint('#000000', heightCanvas);
  relief = heightCanvas.getContext('2d');
  const height = relief.getImageData(0, 0, R, R).data;
  relief = null;
  const W = R * 2, pw = white.getContext('2d').getImageData(0, 0, W, W).data, pb = black.getContext('2d').getImageData(0, 0, W, W).data, packed = new Uint8Array(W * W * 4);
  for (let i = 0; i < packed.length; i += 4) { packed[i] = pb[i]; packed[i + 1] = pb[i + 1]; packed[i + 2] = pb[i + 2]; packed[i + 3] = Math.max(0, Math.max(pw[i] - pb[i], pw[i + 1] - pb[i + 1], pw[i + 2] - pb[i + 2])); }
  // Alpha is the contribution of the wall tint in this paired black/white
  // bake. Leave glass, painted trim and openings out of the patina.
  const masonry=['house','shop','apartment','office','public'].includes(style);
  const wear=masonry ? (style==='office'?.44:finish==='brick'?1.12:.87) : 0;
  if(wear){
    // Bake a narrow contact shadow and runoff below actual glazing.
    // Use the relief mask so blank bays and painted trim stay untouched.
    const rock=atob(mineralGrain.stone);
    const drip=new Float32Array(W),sill=new Uint8Array(W);
    const pane=(x,y)=>height[((y>>1)*R+(x>>1))*4]<80;
    for(let y=0;y<W;y++){
      const splash=part==='upper'?0:Math.max(0,((y%R)/R-.82)/.18);
      for(let x=0;x<W;x++){
        const i=(y*W+x)*4+3;
        if(y%R===0){drip[x]=0;sill[x]=0;}
        if(pane(x,y)){
          const edge=x%R>5&&x%R<R-6&&(!pane(x-5,y)||!pane(x+5,y));
          drip[x]=edge?.23:.16;
          sill[x]=edge?7:4;
          continue;
        }
        if(drip[x]>0)drip[x]*=drip[x]>.161?.977:.84;
        if(packed[i]<140)continue;
        const grain=rock.charCodeAt(((y&127)<<7)+(x&127))-128;
        const run=rock.charCodeAt((((y>>3)&127)<<7)+((x>>1)&127))-128;
        // A ledge shelters a strip immediately below it. Water escapes
        // via the jambs, leaving tapered streaks with irregular edges.
        const lip=sill[x]?sill[x]--*.026:0;
        const streak=Math.max(0,-run-4)*(.28+.8*splash+drip[x]*2.1);
        packed[i]=Math.min(255,Math.round(packed[i]*(1+wear*(.004*grain-.005*streak-.075*splash-drip[x]-lip))));
      }
    }
  }
  const texture = new THREE.DataTexture(packed, W, W, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 16; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.repeat.set(0.5, 0.5); texture.needsUpdate = true;
  const c = canvas(W); { const m = c.getContext('2d'); m.drawImage(white, 0, 0); m.globalAlpha = 0.5; m.drawImage(black, 0, 0); }   // a mid-toned wall, for what shows through lit windows at night
  // relief (normal map), and a roughness map that makes only the glass glossy
  const normalCanvas = canvas(R), roughCanvas = canvas(R), nctx = normalCanvas.getContext('2d'), rctx = roughCanvas.getContext('2d');
  const nimg = nctx.createImageData(R, R), rimg = rctx.createImageData(R, R), mctx = mask.getContext('2d'), mimg = mctx.createImageData(R, R);
  const at = (x, y) => height[(((y + R) % R) * R + (x + R) % R) * 4];
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
    const i = (y * R + x) * 4, dx = (at(x + 1, y) - at(x - 1, y)) / 255 * 3.2, dy = (at(x, y + 1) - at(x, y - 1)) / 255 * 3.2, len = Math.hypot(dx, dy, 1), isGlass = height[i] < 80;
    nimg.data[i] = (-dx / len * 0.5 + 0.5) * 255; nimg.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255; nimg.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; nimg.data[i + 3] = 255;
    rimg.data[i] = 255; rimg.data[i + 1] = isGlass ? 34 : 236 + (wear && height[i]===128 ? (packed[4*(2*y*W+2*x)+3]-225)*.07 : 0); rimg.data[i + 2] = 0; rimg.data[i + 3] = 255;
    if (isGlass) { mimg.data[i] = mimg.data[i + 1] = mimg.data[i + 2] = 255; }       // the glass of all four bays (their windows can differ)
  }
  for (let j = 3; j < mimg.data.length; j += 4) mimg.data[j] = 255;
  nctx.putImageData(nimg, 0, 0); rctx.putImageData(rimg, 0, 0); mctx.putImageData(mimg, 0, 0);
  // Match the top-down UVs of the colour DataTexture and the lit mask.
  const plain = cv => { const tx = new THREE.CanvasTexture(cv); tx.flipY = false; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(0.5, 0.5); return tx; };
  // The relief of a wall does not depend on its colour, so walls of the same kind share one pair of relief pictures however many colours they come in
  // (each colour used to carry its own copy: about a third of all the picture memory of a town).
  { const rk = `${style}|${part}|${finish}`; let shared = RELIEF.get(rk); if (!shared) RELIEF.set(rk, shared = { normal: plain(normalCanvas), rough: plain(roughCanvas) });
    texture.userData.normal = shared.normal; texture.userData.rough = shared.rough; }
  // Window lights at night: a 4×4 block of bays in one picture, each bay either lit or dark
  const N = 4, T = 64, lit = canvas(N * T), L = lit.getContext('2d'), random = rng(seed * 13 + 7);
  const chance = part === 'upper' ? ({ office: 0.35, tower: 0.4, warehouse: 0.15, temple: 0.2, shrine: 0.2, shed: 0.1 }[style] ?? 0.55) : ({ shop: 0.92, warehouse: 0.2, temple: 0.3, shrine: 0.3, shed: 0.1 }[style] ?? 0.6);
  const warm = ['#ffd9a0', '#ffc878', '#fff0cf', '#ffe2b0', '#dfeaff'];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    L.globalCompositeOperation = 'source-over'; L.drawImage(mask, (i & 1) * S, (j & 1) * S, S, S, i * T, j * T, T, T);
    L.globalCompositeOperation = 'multiply';
    const on = random() < chance, tone = warm[Math.floor(random() * warm.length)];
    L.fillStyle = on ? shade(tone, -random() * 0.25) : '#0b0e16'; L.fillRect(i * T, j * T, T, T);
    if (on) { L.globalAlpha = 0.62; L.drawImage(c, (i & 1) * R, (j & 1) * R, R, R, i * T, j * T, T, T); L.globalAlpha = 1; }   // let the inside (goods, curtains) show through
  }
  const litTexture = toTexture(lit); litTexture.repeat.set(1 / N, 1 / N);
  texture.userData.lit = litTexture;
  FACADE_SHARED.set(sk, texture);
  return texture;
}

// --- Roofs -------------------------------------------------------------------
export function roofTexture(style, color, seed = 1) {
  const S = 128, c = canvas(S * 2), ctx = c.getContext('2d'), random = rng(seed), hc = canvas(S), H = hc.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = color; ctx.fillRect(0, 0, S, S);
  H.fillStyle = '#808080'; H.fillRect(0, 0, S, S);
  if (style === 'kawara' || style === 'kawara-white' || style === 'kawara-fine') { const joints = style !== 'kawara', fine = style === 'kawara-fine';   // 'kawara-fine': the same pointing seen thinner, so that a dark roof stays dark (Kumamoto)
    //    // 'kawara-white': the joints of the tiles pointed with white plaster (Himeji)
    for (let y = 0; y < S; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, y + 13, S, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, y, S, 3);
      const g = H.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#b8b8b8'); g.addColorStop(0.8, '#707070'); g.addColorStop(1, '#303030'); H.fillStyle = g; H.fillRect(0, y, S, 16);   // each course steps down and overlaps
      for (let x = 0; x < S; x += 16) {
        const ox = x + (y / 16 % 2) * 8;
        ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(ox, y, 2, 16);
        if (random() < 0.3) { ctx.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + random() * 0.07})`; ctx.fillRect(ox + 2, y, 14, 13); }      // colour variation tile by tile
        if (joints && fine) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(ox + 5.2, y, 0.8, 16); ctx.fillRect(ox + 11.2, y, 0.8, 16); ctx.fillRect(ox + 5, y + 12.4, 7, 1); }
        else if (joints) { ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.fillRect(ox + 5, y, 1.3, 16); ctx.fillRect(ox + 11, y, 1.3, 16); ctx.fillRect(ox + 5, y + 12, 7, 1.6); }
        H.fillStyle = 'rgba(0,0,0,0.45)'; H.fillRect(ox, y, 2, 16); H.fillStyle = 'rgba(255,255,255,0.25)'; H.fillRect(ox + 6, y, 5, 16);                              // rounded ridges
      }
    }
  } else if (style === 'kokera') { // very thin staggered wooden shingles, not masonry or tile ribs; procedural texture
    for(let row=0,y=0;y<S;row++,y+=4){
      const g=H.createLinearGradient(0,y,0,y+4);g.addColorStop(0,'#a0a0a0');g.addColorStop(.9,'#777777');g.addColorStop(1,'#626262');H.fillStyle=g;H.fillRect(0,y,S,4);
      for(let x=row%2?-5:0;x<S;x+=10){ctx.fillStyle=shade(color,(random()-.5)*.1);ctx.fillRect(x,y,9.85,3.75);
        ctx.fillStyle='rgba(0,0,0,.09)';ctx.fillRect(x,y+3.5,10,.5);
        ctx.fillStyle='rgba(255,255,255,.035)';ctx.fillRect(x+1+random()*7,y+.5,.35,2.9);}
    }
  } else if (style === 'slate') {                                                                // small slates in staggered courses
    for (let r = 0, y = 0; y < S; y += 8, r++) for (let x = r % 2 ? -6 : 0; x < S; x += 12) { ctx.fillStyle = shade(color, (random() - 0.5) * 0.16); ctx.fillRect(x, y, 11.4, 7.4); H.fillStyle = '#b0b0b0'; H.fillRect(x, y + 1, 11, 6.5); }
  } else if (style === 'metal') {
    for (let x = 0; x < S; x += 16) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x, 0, 2, S); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 2, 0, 2, S); H.fillStyle = '#e0e0e0'; H.fillRect(x, 0, 3, S); }
  } else {
    speckle(ctx, S, S, random, 0.09, 500);
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, 0, S, 2); ctx.fillRect(0, 0, 2, S);
    for (let i = 0; i < 5; i++) { const x = random() * S, y = random() * S, g = ctx.createRadialGradient(x, y, 1, x, y, 14 + random() * 22); g.addColorStop(0, 'rgba(40,40,36,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }   // marks left by puddles
    H.fillStyle = '#606060'; H.fillRect(0, 0, S, 2); H.fillRect(0, 0, 2, S);
  }
  speckle(ctx, S, S, random, 0.04);
  for (let i = 0; i < 6; i++) { const x = random() * S, len = 20 + random() * 60, y = random() * S, g = ctx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, 'rgba(30,30,26,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 3 + random() * 6, len); }   // rain streaks
  const texture = toTexture(c);
  texture.userData.normal = reliefNormal(hc, style === 'flat' ? 1.2 : 3.5);
  return texture;
}

// --- Signs, awnings, vending machines ------------------------------------------------------
export function signTexture(text, background, color, vertical = false, face = '', aspect = 0, category = '') {
  if (aspect && !text.startsWith('~')) {
    const h = vertical ? 448 : 128, w = Math.max(48, Math.round(h * Math.min(8,aspect)));
    const sheet=canvas(w,h), ctx=sheet.getContext('2d');
    ctx.fillStyle=background; ctx.fillRect(0,0,w,h);
    lettering(ctx,w,h,text,category,face,color,vertical);
    const patina=ctx.createLinearGradient(0,0,0,h);
    patina.addColorStop(0,'rgba(20,17,12,.24)');
    patina.addColorStop(.055,'rgba(255,251,228,.07)');
    patina.addColorStop(.85,'rgba(0,0,0,.02)');
    patina.addColorStop(1,'rgba(24,19,13,.13)');
    ctx.fillStyle=patina; ctx.fillRect(0,0,w,h);
    return toTexture(sheet,{repeat:false});
  }
  // Drawn at twice the size it used to be, so that a sign stays sharp when you stand in front of it.
  const K = 2, w = vertical ? 64 : 256, h = vertical ? 256 : 64, c = canvas(w * K, h * K), ctx = c.getContext('2d');
  ctx.scale(K, K);
  ctx.fillStyle = background; ctx.fillRect(0, 0, w, h);
  { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.10)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  ctx.strokeStyle = shade(background, -0.3); ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  ctx.strokeStyle = shade(background, 0.2); ctx.lineWidth = 0.8; ctx.strokeRect(4.5, 4.5, w - 9, h - 9);
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 44px "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';
  if (text.startsWith('~')) {                                            // The script of this world: it reads as lettering, but it is no real script. Each character is a few clean strokes.
    const chars = [...text.slice(1)], size = Math.min(40, (vertical ? h : w) / (chars.length + 0.8));
    ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    chars.forEach((ch, i) => {
      const cx = vertical ? w / 2 : w / 2 + (i - (chars.length - 1) / 2) * size * 1.12, cy = vertical ? h / 2 + (i - (chars.length - 1) / 2) * size * 1.12 : h / 2 + 1, r = rng(ch.codePointAt(0) * 31 + 7), s = size * 0.4;
      ctx.lineWidth = size * 0.11;
      const P = () => [cx + (Math.round(r() * 2) - 1) * s, cy + (Math.round(r() * 2) - 1) * s];                              // strokes join points of a 3 × 3 grid, as written characters do
      for (let k = 0, n = 3 + Math.floor(r() * 3); k < n; k++) {
        const a = P(); let b2 = P(); if (a[0] === b2[0] && a[1] === b2[1]) b2 = [a[0] + s, a[1]];
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        if (r() < 0.3) { const m = P(); ctx.quadraticCurveTo(m[0], m[1], b2[0], b2[1]); } else ctx.lineTo(b2[0], b2[1]);
        ctx.stroke();
      }
      if (r() < 0.4) { ctx.beginPath(); ctx.arc(cx + (r() - 0.5) * s, cy - s * 0.9, size * 0.06, 0, 7); ctx.fill(); }
    });
  } else {
    // Real words, lettered as a sign painter sets them out: each character on its own centre, spread evenly over the board with air at both ends,
    // in the face of the trade (FACES in trades.js; the faces themselves are in fonts.js), and the board dressed to match the face.
    const chars = [...text], n = chars.length, long = vertical ? h : w, short = vertical ? w : h, family = `${face ? `"${face}", ` : ''}"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif`;
    const size = Math.min(short * (face === 'HK Brush' ? 0.8 : 0.7), long * 0.86 / (n + (n < 3 ? 0.9 : 0.25))), pitch = Math.min(size * (vertical ? (n < 3 ? 1.25 : 1.08) : n < 3 ? 1.9 : n < 4 ? 1.35 : 1.06), long * (vertical ? 0.7 : 0.84) / n), wood = face === 'HK Brush' && luminance(background) < 0.2;
    if (wood) { const r = rng(n * 131 + text.codePointAt(0)); ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.6; for (let k = 0; k < 26; k++) { const y0 = r() * h; ctx.beginPath(); ctx.moveTo(0, y0); ctx.bezierCurveTo(w * 0.3, y0 + (r() - 0.5) * 6, w * 0.7, y0 + (r() - 0.5) * 6, w, y0 + (r() - 0.5) * 4); ctx.stroke(); } }
    if (face === 'HK Retro') { ctx.strokeStyle = color; ctx.globalAlpha = 0.75; ctx.lineWidth = 1; for (const o of [7.5, 9.5]) { if (vertical) { ctx.strokeRect(o, o, w - o * 2, h - o * 2); } else ctx.strokeRect(o, o, w - o * 2, h - o * 2); } ctx.globalAlpha = 1; }
    if (face === 'HK Heavy' && luminance(background) > 0.6) { ctx.fillStyle = color; if (vertical) { ctx.fillRect(6, 6, w - 12, 9); ctx.fillRect(6, h - 15, w - 12, 9); } else { ctx.fillRect(6, 6, 9, h - 12); ctx.fillRect(w - 15, 6, 9, h - 12); } }   // the coloured bands at the ends of a clinic's or a chemist's board
    ctx.font = `${face ? 400 : 700} ${size}px ${family}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const put = (ch, x, y) => { ctx.save(); ctx.translate(x, y); if (face === 'HK Pop') ctx.rotate(-0.045); if (vertical && 'ー～−-'.includes(ch)) ctx.rotate(Math.PI / 2);
      if (face === 'HK Heavy' || face === 'HK Round') { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillText(ch, 1.2, 1.6, short - 8); }                          // letters cut from board stand a little off the face
      ctx.fillStyle = color; ctx.fillText(ch, 0, 0, short - 8); ctx.restore(); };
    chars.forEach((ch, i) => { const o = (i - (n - 1) / 2) * pitch; if (vertical) put(ch, w / 2, h / 2 + o + size * 0.04); else put(ch, w / 2 + o, h / 2 + size * 0.06); });
    if (face === 'HK Pop') { ctx.strokeStyle = luminance(background) > 0.5 ? '#c0392b' : '#ffe9a8'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); if (vertical) { ctx.moveTo(w - 7, h * 0.14); ctx.lineTo(w - 7, h * 0.86); } else { ctx.moveTo(w * 0.14, h - 8); ctx.lineTo(w * 0.86, h - 9.5); } ctx.stroke(); }   // the marker's underline
    { const r = rng(text.codePointAt(0) * 7 + n); ctx.fillStyle = 'rgba(60,50,40,0.05)'; for (let k = 0; k < 7; k++) { const x = r() * w; ctx.fillRect(x, vertical ? h * 0.02 : 4, 1 + r() * 2.5, (vertical ? h : h) * (0.3 + r() * 0.6)); } const g = ctx.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, 'rgba(60,50,40,0)'); g.addColorStop(1, 'rgba(60,50,40,0.12)'); ctx.fillStyle = g; ctx.fillRect(0, h * 0.7, w, h * 0.3); }   // a few years of rain
  }
  return toTexture(c, { repeat: false });
}
/** The front of the recycling box that stands beside a drinks machine: two round mouths, a sticker under each saying what goes in, the band with its name, the notice, the scuffs of years on a pavement. */
export function recycleBinTexture() {
  const K = 2, w = 368, h = 720, c = canvas(w * K, h * K), ctx = c.getContext('2d'), font = '"HK Round", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif', r = rng(411); ctx.scale(K, K);
  { const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#cfd5d8'); g.addColorStop(0.15, '#e3e7e9'); g.addColorStop(0.85, '#dde1e3'); g.addColorStop(1, '#c3c9cc'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, 232, w, 3); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(0, 235, w, 2);                         // the moulded step below the mouths
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [[98, 'ペットボトル', '#1f6fb5'], [270, 'カン・ビン', '#d1432f']].forEach(([cx, label, col], i) => {
    ctx.fillStyle = '#b9bfc2'; ctx.beginPath(); ctx.arc(cx, 120, 66, 0, 7); ctx.fill(); { const g = ctx.createRadialGradient(cx, 126, 8, cx, 120, 56); g.addColorStop(0, '#000000'); g.addColorStop(1, '#17191b'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, 120, 56, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(cx, 120); ctx.lineTo(cx + Math.cos(k * 1.047) * 54, 120 + Math.sin(k * 1.047) * 54); ctx.stroke(); }   // the slit rubber behind the mouth
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(cx - 74, 252, 148, 92, 8); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(cx - 72, 254, 144, 88, 7); ctx.stroke();
    ctx.fillStyle = col; if (i === 0) { ctx.beginPath(); ctx.roundRect(cx - 54, 276, 22, 52, 7); ctx.fill(); ctx.fillRect(cx - 48, 264, 10, 14); ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 54, 296, 22, 12); }   // a bottle
    else { ctx.beginPath(); ctx.roundRect(cx - 56, 272, 24, 56, 4); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 56, 280, 24, 3); ctx.fillRect(cx - 56, 320, 24, 3); }                                  // a can
    ctx.fillStyle = col; ctx.font = `400 ${i ? 21 : 18}px ${font}`; ctx.fillText(label, cx + 18, 300, 96); });
  ctx.fillStyle = '#2f8a55'; ctx.fillRect(0, 372, w, 70); ctx.fillStyle = '#ffffff'; ctx.font = `400 30px ${font}`; ctx.fillText('リサイクルボックス', w / 2, 408, w - 40);
  ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.roundRect(40, 470, w - 80, 74, 6); ctx.fill(); ctx.fillStyle = '#c0392b'; ctx.font = `400 17px ${font}`; ctx.fillText('家庭ごみを入れないでください', w / 2, 495, w - 100); ctx.fillStyle = '#3a3d40'; ctx.font = `400 13px ${font}`; ctx.fillText('空容器専用', w / 2, 522);
  ctx.fillStyle = 'rgba(70,60,45,0.16)'; for (let k = 0; k < 26; k++) ctx.fillRect(r() * w, 560 + r() * 150, 6 + r() * 40, 1 + r() * 2.5);                       // scuffs low down
  ctx.fillStyle = 'rgba(70,60,45,0.07)'; for (let k = 0; k < 8; k++) ctx.fillRect(r() * w, 20 + r() * 200, 1.5 + r() * 2, 60 + r() * 200);
  { const g = ctx.createLinearGradient(0, h - 110, 0, h); g.addColorStop(0, 'rgba(60,50,40,0)'); g.addColorStop(1, 'rgba(60,50,40,0.34)'); ctx.fillStyle = g; ctx.fillRect(0, h - 110, w, 110); }
  return toTexture(c, { repeat: false });
}
/** The front of a Japanese street post box (the square red one with two slots): the two mouths under their plates, the mark of the post, the table of collection times, the door with its lock. */
export function postBoxTexture() {
  const K = 2, w = 400, h = 496, c = canvas(w * K, h * K), ctx = c.getContext('2d'), red = '#d0271d', font = '"HK Heavy", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif'; ctx.scale(K, K);
  { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dc3226'); g.addColorStop(0.6, red); g.addColorStop(1, '#b52017'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  const plate = (x, y, pw, ph, r = 5) => { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 2, pw, ph, r); ctx.fill(); ctx.fillStyle = '#f7f6f1'; ctx.beginPath(); ctx.roundRect(x, y, pw, ph, r); ctx.fill(); };
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [['手紙・はがき', 16], ['その他の郵便物', 208]].forEach(([label, x], i) => {                                   // each mouth: its plate, the dark opening, the steel flap that hangs in it, the lip below
    plate(x, 20, 176, 40); ctx.fillStyle = i ? '#1f5fa8' : red; ctx.font = `400 ${i ? 19 : 22}px ${font}`; ctx.fillText(label, x + 88, 41, 164);
    ctx.fillStyle = '#7d1610'; ctx.beginPath(); ctx.roundRect(x, 70, 176, 58, 6); ctx.fill(); ctx.fillStyle = '#0d0d0e'; ctx.beginPath(); ctx.roundRect(x + 7, 78, 162, 40, 4); ctx.fill();
    { const g = ctx.createLinearGradient(0, 84, 0, 116); g.addColorStop(0, '#6d7275'); g.addColorStop(0.5, '#c9cdce'); g.addColorStop(1, '#8a8f92'); ctx.fillStyle = g; ctx.fillRect(x + 11, 86, 154, 26); } ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 11, 110, 154, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 2, 128, 172, 3); });
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(150, 158); ctx.lineTo(250, 158); ctx.moveTo(158, 180); ctx.lineTo(242, 180); ctx.moveTo(200, 180); ctx.lineTo(200, 222); ctx.stroke();   // the mark of the post
  plate(40, 244, 320, 104, 6); ctx.fillStyle = '#2b2b2b'; ctx.font = `400 15px ${font}`; ctx.fillText('取集時刻', 200, 259);                                                                                              // the collection times
  ctx.strokeStyle = '#8d9296'; ctx.lineWidth = 1; for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(50, 272 + r * 18); ctx.lineTo(350, 272 + r * 18); ctx.stroke(); } for (const x of [120, 200, 280]) { ctx.beginPath(); ctx.moveTo(x, 272); ctx.lineTo(x, 340); ctx.stroke(); }
  ctx.font = `400 12px ${font}`; [['平日', '9:30', '13:00', '16:30'], ['土曜', '9:30', '13:00', '16:00'], ['休日', '10:00', '14:00', '―']].forEach((row, r) => row.forEach((v, k) => { ctx.fillStyle = k ? '#2b2b2b' : red; ctx.fillText(v, 85 + k * 78, 282 + r * 18 + 9 - 9 + 9); }));
  ctx.strokeStyle = 'rgba(0,0,0,0.38)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(26, 366, 348, 112, 6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(28, 368, 348, 112, 6); ctx.stroke();   // the door the postman opens
  ctx.fillStyle = '#c9cdce'; ctx.beginPath(); ctx.arc(330, 422, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#3a3d40'; ctx.fillRect(328, 414, 4, 16); ctx.fillStyle = '#7d1610'; for (const y of [380, 464]) ctx.fillRect(34, y, 26, 6);                    // its lock and hinges
  { const r = rng(77); ctx.fillStyle = 'rgba(60,20,10,0.10)'; for (let k = 0; k < 9; k++) ctx.fillRect(r() * w, 130 + r() * 200, 1.5 + r() * 2, 40 + r() * 120); const g = ctx.createLinearGradient(0, h - 60, 0, h); g.addColorStop(0, 'rgba(40,20,10,0)'); g.addColorStop(1, 'rgba(40,20,10,0.3)'); ctx.fillStyle = g; ctx.fillRect(0, h - 60, w, 60); }
  return toTexture(c, { repeat: false });
}
/** The front of an air conditioner's outdoor unit (left three quarters of the picture) and the fins of its heat exchanger (the right quarter). */
export function acUnitTexture() {
  const K = 2, w = 512, h = 256, c = canvas(w * K, h * K), ctx = c.getContext('2d'), fw = 384, body = '#e7e6e0'; ctx.scale(K, K);
  { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#efeee9'); g.addColorStop(0.5, body); g.addColorStop(1, '#d5d4cd'); ctx.fillStyle = g; ctx.fillRect(0, 0, fw, h); }
  const cx = 138, cy = 128, R = 104;
  ctx.fillStyle = '#c9c8c1'; ctx.beginPath(); ctx.arc(cx, cy, R + 7, 0, 7); ctx.fill();                                    // the pressed ring round the opening
  { const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, R); g.addColorStop(0, '#3a3e42'); g.addColorStop(1, '#17191b'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(120,128,134,0.5)'; for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R - 8, a, a + 0.95); ctx.quadraticCurveTo(cx + Math.cos(a + 0.2) * R * 0.5, cy + Math.sin(a + 0.2) * R * 0.5, cx, cy); ctx.fill(); }   // the fan behind the guard
  ctx.strokeStyle = '#dedcd5'; ctx.lineWidth = 2.2; for (let r = 30; r <= R; r += 9.5) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }                 // the guard: rings of wire
  ctx.lineWidth = 3.4; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); ctx.lineTo(cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4)); ctx.stroke(); }   // and its spokes
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, 25, 0, 7); ctx.fill(); ctx.fillStyle = '#9aa0a3'; ctx.fillRect(cx - 11, cy - 4, 22, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(262, 0, 2, h); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(264, 0, 1.5, h);                        // the seam of the side panel
  ctx.fillStyle = '#f6f6f2'; ctx.fillRect(284, 150, 78, 62); ctx.fillStyle = '#8d9296'; for (let k = 0; k < 7; k++) ctx.fillRect(290, 157 + k * 7.5, 30 + (k * 37 % 34), 2.4); ctx.fillStyle = '#c0392b'; ctx.fillRect(344, 156, 12, 12);   // the rating plate
  ctx.fillStyle = '#b9bdbf'; ctx.fillRect(292, 28, 62, 13); ctx.fillStyle = '#5d6366'; ctx.fillRect(298, 32, 40, 5);                                              // the maker's badge
  ctx.fillStyle = '#a9adad'; for (const [x, y] of [[8, 8], [fw - 8, 8], [8, h - 8], [fw - 8, h - 8], [270, 8], [270, h - 8]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
  { const g = ctx.createLinearGradient(0, h - 26, 0, h); g.addColorStop(0, 'rgba(90,80,60,0)'); g.addColorStop(1, 'rgba(90,80,60,0.28)'); ctx.fillStyle = g; ctx.fillRect(0, h - 26, fw, 26); }   // rain and dust along the foot
  ctx.fillStyle = '#2f3336'; ctx.fillRect(fw, 0, w - fw, h); ctx.fillStyle = '#7d8589'; for (let x = fw + 2; x < w; x += 3.2) ctx.fillRect(x, 6, 1.1, h - 12); ctx.fillStyle = body; ctx.fillRect(fw, 0, w - fw, 6); ctx.fillRect(fw, h - 8, w - fw, 8); for (const y of [h * 0.34, h * 0.67]) ctx.fillRect(fw, y, w - fw, 3);
  return toTexture(c, { repeat: false });
}
/** The board a shop puts out on the pavement: a frame, the name, and under it the day's lines written by hand (chalk on a dark board, a marker on a light one). */
export function standBoardTexture(text, background = '#2f3b33', color = '#f3efe2', face = '') {
  const K = 2, w = 160, h = 288, c = canvas(w * K, h * K), ctx = c.getContext('2d'), r = rng(text.codePointAt(0) * 13 + text.length), dark = luminance(background) < 0.3; ctx.scale(K, K);
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, h - 4, w, 4); ctx.fillStyle = background; ctx.fillRect(9, 9, w - 18, h - 18);
  if (dark) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < 14; k++) ctx.fillRect(12 + r() * (w - 60), 14 + r() * (h - 40), 20 + r() * 50, 3 + r() * 9); }                          // where the chalk was wiped
  const chars = [...text], n = chars.length, size = Math.min(52, (w - 30) / Math.max(1.6, n * 0.92)), family = `${face ? `"${face}", ` : ''}"Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${face ? 400 : 700} ${size}px ${family}`;
  chars.forEach((ch, i) => ctx.fillText(ch, w / 2 + (i - (n - 1) / 2) * size * 1.02, 52, size));
  ctx.strokeStyle = color; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(22, 88); ctx.lineTo(w - 22, 86 + r() * 3); ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let row = 0; row < 6; row++) { const y = 112 + row * 26, len = 50 + r() * 40; ctx.lineWidth = 1.7; ctx.globalAlpha = 0.85; ctx.beginPath(); let x = 22; ctx.moveTo(x, y);                 // a line of writing: short strokes up and down along the row
    while (x < 22 + len) { x += 3 + r() * 5; ctx.lineTo(x, y + (r() - 0.5) * 11); if (r() < 0.25) { x += 5; ctx.moveTo(x, y + (r() - 0.5) * 6); } } ctx.stroke();
    ctx.fillStyle = dark ? '#f2d98a' : '#c0392b'; ctx.globalAlpha = 0.9; ctx.font = `700 13px ${family}`; ctx.textAlign = 'right'; ctx.fillText(String(Math.round(3 + r() * 9) * 50 + 300), w - 20, y + 1); }       // and what it costs
  ctx.globalAlpha = 1; { const g = ctx.createLinearGradient(0, h * 0.75, 0, h); g.addColorStop(0, 'rgba(40,30,20,0)'); g.addColorStop(1, 'rgba(40,30,20,0.22)'); ctx.fillStyle = g; ctx.fillRect(0, h * 0.75, w, h * 0.25); }
  return toTexture(c, { repeat: false });
}
/** A noren: cloth in panels joined at the top and parted below, with the trade written across it, one character to a panel where they fit. */
export function norenTexture(text, cloth = '#1f3f6e', ink = '#f4f1e6', face = 'HK Brush') {
  const K = 2, w = 256, h = 96, c = canvas(w * K, h * K), ctx = c.getContext('2d'), chars = [...text], panels = Math.max(3, Math.min(5, chars.length + (chars.length < 3 ? 2 : 1)));
  ctx.scale(K, K); ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = cloth; ctx.fillRect(0, 0, w, h);
  { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.18, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,0.07)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  for (let x = 0; x < w; x += 3) { ctx.fillStyle = `rgba(${x % 2 ? 255 : 0},${x % 2 ? 255 : 0},${x % 2 ? 255 : 0},0.035)`; ctx.fillRect(x, 0, 1, h); }                // the weave
  for (let k = 0; k < panels; k++) { const g = ctx.createLinearGradient(k * w / panels, 0, (k + 1) * w / panels, 0); g.addColorStop(0, 'rgba(0,0,0,0.13)'); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.13)'); ctx.fillStyle = g; ctx.fillRect(k * w / panels, h * 0.2, w / panels, h * 0.8); }   // each panel hangs in a soft fold
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const first = Math.floor((panels - chars.length) / 2), size = Math.min(h * 0.56, w / panels * 0.86);
  ctx.font = `400 ${size}px "${face}", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", "Hiragino Sans", "Noto Sans CJK JP", serif`;
  chars.forEach((ch, i) => ctx.fillText(ch, (first + i + 0.5) * w / panels, h * 0.56, w / panels * 0.9));
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, w, 5);                                                              // the sleeve the rod goes through
  ctx.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < panels; k++) { ctx.beginPath(); ctx.moveTo(k * w / panels, h); ctx.quadraticCurveTo((k + 0.5) * w / panels, h - 5, (k + 1) * w / panels, h); ctx.lineTo((k + 1) * w / panels, h + 2); ctx.lineTo(k * w / panels, h + 2); ctx.fill(); }   // (the hems do not hang dead level)
  ctx.globalCompositeOperation = 'source-over';
  return toTexture(c, { repeat: false });
}
export function awningTexture(color) {
  const c = canvas(64), ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = shade(color, 0.55); for (let x = 0; x < 64; x += 16) ctx.fillRect(x, 0, 8, 64);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 54, 64, 10);
  return toTexture(c);
}
export function vendingTexture(color) {
  // Left half: the front of a drinks machine (lit window with three shelves of bottles and cans, a price and a button under each, the coin and note slots,
  // the delivery flap, a recycling mark). Right half: the plain side, with a band and a maker's panel.
  const K = 4, c = canvas(128 * K, 128 * K), ctx = c.getContext('2d'), R = (col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }, random = rng(color.charCodeAt(1) * 7 + color.charCodeAt(3));
  ctx.scale(K, K);
  R(color, 0, 0, 128, 128);
  R(shade(color, -0.3), 0, 0, 64, 3); R(shade(color, -0.35), 0, 119, 64, 9); R(shade(color, 0.12), 2, 3, 60, 1);
  R('#20242a', 4, 6, 56, 62); R('#f1f5f6', 5.5, 7.5, 53, 59);                                                              // window
  for (let r = 0; r < 3; r++) {
    const y = 9 + r * 19.5; R('#d9dfe1', 5.5, y + 13.5, 53, 1); R('#c3cacd', 5.5, y + 14.5, 53, 4.5);
    // (the bottles, cans, tags and buttons are real parts in front of this picture: see scatter.js)
  }
  R('rgba(255,255,255,0.28)', 5.5, 7.5, 53, 3); R('rgba(255,255,255,0.10)', 40, 7.5, 6, 59);
  R('#2a2d30', 5, 71, 54, 13); R('#0f1113', 44, 73, 12, 3.2); R('#8d9294', 45, 73.6, 10, 0.8); R('#0f1113', 46, 78, 3, 4.5); R('#c9cccd', 51, 78, 4, 4.5); R('#3ad27a', 8, 73.5, 14, 4); R('#f4f4f1', 8, 79.5, 30, 2.4);
  R('#15181a', 12, 92, 40, 15); R('#2b2f33', 13.5, 93.5, 37, 12); R('rgba(255,255,255,0.12)', 13.5, 93.5, 37, 2);            // delivery flap
  R('#f4f4f1', 6, 110, 12, 6); R('#2f8a55', 7.5, 111.5, 9, 3); R(shade(color, 0.2), 22, 110, 36, 6);
  R(shade(color, -0.3), 64, 0, 64, 3); R(shade(color, -0.35), 64, 119, 64, 9);                                               // the side
  R(shade(color, -0.12), 64, 40, 64, 14); R('#f4f4f1', 64, 56, 64, 1.2); R(shade(color, 0.14), 76, 14, 40, 18); R('#f4f4f1', 80, 20, 32, 2); R('#f4f4f1', 84, 25, 24, 1.4);
  for (let y = 96; y < 116; y += 3) R('rgba(0,0,0,0.25)', 78, y, 36, 1.2);                                                    // louvres
  return toTexture(c, { repeat: false, flipY: true });
}
// Concrete block wall: courses of blocks with dark joints, each block a slightly different grey, rain stains from the top, and here and there a pierced block.
export function blockWallTexture(seed = 31) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed), bw = S / 4, bh = S / 8;
  ctx.fillStyle = '#b9b6ad'; ctx.fillRect(0, 0, S, S);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh, t = random();
    ctx.fillStyle = t < 0.5 ? `rgba(0,0,0,${(t * 0.14).toFixed(3)})` : `rgba(255,255,255,${((t - 0.5) * 0.16).toFixed(3)})`;
    for (const dx of [0, S]) ctx.fillRect(x + dx + 1, y + 1, bw - 2, bh - 2);
  }
  ctx.fillStyle = 'rgba(70,68,62,0.75)';
  for (let row = 0; row < 8; row++) { ctx.fillRect(0, row * bh, S, 2); for (let col = 0; col < 4; col++) ctx.fillRect((col * bw + (row % 2) * bw / 2) % S, row * bh, 2, bh); }
  for (let i = 0; i < 26; i++) { const x = random() * S, len = 30 + random() * 120; const g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, 'rgba(50,48,42,0.22)'); g.addColorStop(1, 'rgba(50,48,42,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, 2 + random() * 5, len); }
  speckle(ctx, S, S, random, 0.05, 900);
  return toTexture(c);
}
// Wooden fence boards: upright planks with gaps, grain and the odd knot
export function plankTexture(seed = 37) {
  const S = 128, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed), n = 8, w = S / n;
  ctx.fillStyle = '#e6e6e6'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) { const t = random(); ctx.fillStyle = t < 0.5 ? `rgba(0,0,0,${(t * 0.2).toFixed(3)})` : `rgba(255,255,255,${((t - 0.5) * 0.2).toFixed(3)})`; ctx.fillRect(i * w, 0, w, S); ctx.fillStyle = 'rgba(20,14,10,0.6)'; ctx.fillRect(i * w, 0, 1.5, S);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = 'rgba(40,28,20,0.12)'; ctx.fillRect(i * w + 3 + random() * (w - 6), 0, 1, S); } if (random() < 0.4) { ctx.fillStyle = 'rgba(40,28,20,0.35)'; ctx.beginPath(); ctx.ellipse(i * w + w / 2, random() * S, 2.2, 3.4, 0, 0, 7); ctx.fill(); } }
  return toTexture(c);
}

// --- Water and sky -----------------------------------------------------------------
// Ripples on water (normal map). Two layers sliding in different directions make the glints and reflections move.
export function rippleNormal(seed = 9) {
  const S = 128, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = random() * S, y = random() * S, rx = 5 + random() * 12, ry = 1.5 + random() * 3, up = random() < 0.5;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rx); g.addColorStop(0, up ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.save(); ctx.translate(x + dx, y + dy); ctx.scale(1, ry / rx * 2.2); ctx.translate(-x - dx, -y - dy); ctx.fillStyle = g; ctx.fillRect(x + dx - rx, y + dy - rx, rx * 2, rx * 2); ctx.restore();
    }
  }
  return reliefNormal(c, 2.6);
}

// stonework (revetments and stone steps)
// Fold grain into the existing colour tile once. The two wrapping octaves
// have no directional lighting baked in and keep the original joint spacing.
function grain(ctx, size, kind) {
  const field = atob(mineralGrain[kind]), n = Math.sqrt(field.length);
  const image = ctx.getImageData(0, 0, size, size), data = image.data;
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const u=Math.floor(x*n/size), v=Math.floor(y*n/size);
    const a=field.charCodeAt(v*n+u)-128;
    const b=field.charCodeAt((2*u%n)*n+(n-1-2*v%n))-128;
    const offset=.8*a+.45*b, i=4*(y*size+x);
    for (let k=i; k<i+3; k++) data[k]+=offset;
  }
  ctx.putImageData(image,0,0);
}

export function stoneTexture(color, seed = 31, detailed = false) {
  const S = 128, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = shade(color, -0.35); ctx.fillRect(0, 0, S, S);
  for (let row = 0; row < 4; row++) for (let x = -20 + (row % 2) * 18; x < S;) {
    const w = 26 + random() * 26, tone = (random() - 0.5) * 0.24;
    ctx.fillStyle = shade(color, tone); ctx.fillRect(x + 1.5, row * 32 + 1.5, w - 3, 29);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x + 1.5, row * 32 + 1.5, w - 3, 3);
    ctx.fillStyle = 'rgba(40,60,40,0.10)'; ctx.fillRect(x + 1.5, row * 32 + 22, w - 3, 8.5);            // moss and water stains near the bottom
    x += w;
  }
  speckle(ctx, S, S, random, 0.08, 300);
  if (detailed) grain(ctx,S,'stone');
  return toTexture(c);
}

// A joint belongs to the masonry mesh. Do not draw a second grid on it.
export function rockTexture(damp=false){
  const size=512, {color,bump}=granite(size,damp);
  const picture=pixels=>{
    const tile=canvas(size);
    tile.getContext('2d').putImageData(new ImageData(pixels,size,size),0,0);
    return tile;
  };
  const tex=toTexture(picture(color));
  tex.userData.normal=reliefNormal(picture(bump),2.18);
  tex.userData.normal.flipY=false;
  return tex;
}

// The stone wall of a castle (ishigaki): big dressed stones of uneven size fitted in rough courses, small stones wedged into the gaps, deep joints,
// rain streaks and moss low down. The picture covers 4 m × 4 m of wall.
export function castleStoneTexture(color, seed = 53) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), hc = canvas(S), H = hc.getContext('2d'), random = rng(seed);
  ctx.fillStyle = shade(color, -0.55); ctx.fillRect(0, 0, S, S); H.fillStyle = '#202020'; H.fillRect(0, 0, S, S);
  const rows = [46, 58, 40, 62, 50]; let y = 0;
  rows.forEach((rh, r) => { let x = -random() * 40;
    while (x < S + 40) { const w = 36 + random() * 58, j = () => (random() - 0.5) * 7, p = [[x + 2 + j(), y + 2 + j()], [x + w * 0.5, y + 1 + j() * 0.6], [x + w - 2 + j(), y + 2 + j()], [x + w - 1 + j() * 0.5, y + rh * 0.5], [x + w - 2 + j(), y + rh - 2 + j()], [x + w * 0.5, y + rh - 1 + j() * 0.6], [x + 2 + j(), y + rh - 2 + j()], [x + 1 + j() * 0.5, y + rh * 0.5]];
      for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { if (oy && !(r === 0 || r === rows.length - 1)) continue;
        const path = t => { t.beginPath(); p.forEach(([px, py], k) => (k ? t.lineTo(px + ox, py + oy) : t.moveTo(px + ox, py + oy))); t.closePath(); };
        const tone = (random() - 0.5) * 0.3; path(ctx); ctx.fillStyle = shade(color, tone); ctx.fill();
        const g = ctx.createLinearGradient(0, y + oy, 0, y + oy + rh); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)'); ctx.fillStyle = g; ctx.fill();
        path(H); const hg = H.createRadialGradient(x + ox + w / 2, y + oy + rh / 2, 2, x + ox + w / 2, y + oy + rh / 2, Math.max(w, rh) * 0.62); hg.addColorStop(0, '#e8e8e8'); hg.addColorStop(0.75, '#c0c0c0'); hg.addColorStop(1, '#606060'); H.fillStyle = hg; H.fill(); }
      if (random() < 0.55) { const sx = x + w - 3, sy = y + rh * (0.2 + random() * 0.6), sr = 4 + random() * 5; ctx.fillStyle = shade(color, -0.12 + random() * 0.2); ctx.beginPath(); ctx.ellipse(sx, sy, sr, sr * 0.75, 0, 0, 7); ctx.fill(); H.fillStyle = '#a0a0a0'; H.beginPath(); H.ellipse(sx, sy, sr, sr * 0.75, 0, 0, 7); H.fill(); }   // a chink stone in the joint
      x += w; }
    y += rh; });
  for (let i = 0; i < 9; i++) { const x = random() * S, len = 60 + random() * 150, y0 = random() * S, g = ctx.createLinearGradient(0, y0, 0, y0 + len); g.addColorStop(0, 'rgba(25,25,22,0.20)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y0, 5 + random() * 12, len); }   // rain streaks
  for (let i = 0; i < 14; i++) { const x = random() * S, y0 = random() * S, g = ctx.createRadialGradient(x, y0, 1, x, y0, 10 + random() * 18); g.addColorStop(0, 'rgba(70,92,52,0.20)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }   // moss
  speckle(ctx, S, S, random, 0.09, 900);
  const texture = toTexture(c); texture.anisotropy = 16; texture.userData.normal = reliefNormal(hc, 5);
  return texture;
}
// Brick laid in courses (English bond: a course of long sides, then a course of ends), with pale mortar. The picture covers 1.2 m × 1.2 m.
export function brickTexture(color, seed = 61) {
  // 2.4 m × 2.4 m of old brickwork: every brick its own tone, a few over-burnt dark ones and pale ones, mortar that has darkened unevenly,
  // white bloom of salts here and there, and faint water marks running down. Covering a larger piece of wall keeps the repeat from showing.
  const S = 512, c = canvas(S), ctx = c.getContext('2d'), hc = canvas(S), H = hc.getContext('2d'), random = rng(seed), rows = 32, rh = S / rows;
  ctx.fillStyle = '#a89e90'; ctx.fillRect(0, 0, S, S); H.fillStyle = '#585858'; H.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(${random() < 0.5 ? '70,62,54' : '226,220,208'},${0.05 + random() * 0.1})`; ctx.fillRect(random() * S, random() * S, 20 + random() * 60, 2 + random() * 3); }   // mortar, uneven
  for (let r = 0; r < rows; r++) { const header = r % 2 === 1, bw = header ? S / 20 : S / 10;
    for (let x = header ? -bw / 2 : 0; x < S; x += bw) { const roll = random(), tone = roll < 0.035 ? -0.26 - random() * 0.1 : roll > 0.97 ? 0.1 + random() * 0.06 : (random() - 0.5) * 0.14;
      for (const ox of x < 0 ? [x, x + S] : [x]) { ctx.fillStyle = shade(color, tone); ctx.fillRect(ox + 1, r * rh + 1.2, bw - 2, rh - 2.4);
        const g = ctx.createLinearGradient(0, r * rh, 0, (r + 1) * rh); g.addColorStop(0, 'rgba(255,240,225,0.10)'); g.addColorStop(1, 'rgba(30,10,5,0.16)'); ctx.fillStyle = g; ctx.fillRect(ox + 1, r * rh + 1.2, bw - 2, rh - 2.4);
        H.fillStyle = `rgb(${200 + Math.round(random() * 30)},${200},${200})`; H.fillRect(ox + 1.5, r * rh + 1.6, bw - 3, rh - 3.2); } } }
  for (let i = 0; i < 26; i++) { const x = random() * S, y = random() * S, w = 14 + random() * 50, h = 10 + random() * 40, g = ctx.createRadialGradient(x, y, 1, x, y, Math.max(w, h)); g.addColorStop(0, `rgba(238,232,222,${0.10 + random() * 0.12})`); g.addColorStop(1, 'rgba(238,232,222,0)'); ctx.fillStyle = g; ctx.fillRect(x - w, y - h, w * 2, h * 2); }   // bloom of salts
  for (let i = 0; i < 40; i++) { const x = random() * S, y = random() * S, len = 60 + random() * 200, g = ctx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(40,28,24,${0.08 + random() * 0.1})`); g.addColorStop(1, 'rgba(40,28,24,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 3 + random() * 9, len); }   // water marks
  speckle(ctx, S, S, random, 0.04, 1600);
  const texture = toTexture(c); texture.anisotropy = 16; texture.userData.normal = reliefNormal(hc, 2.4);
  return texture;
}

// Pale dressed stone (granite bands, sills, cornices): a fine grain of dark and light flecks, joints between the blocks, and the grey of rain and soot
// gathered along the bottom edge of each course. The picture covers 2.4 m × 0.6 m.
export function ashlarTexture(color, seed = 67) {
  const S = 512, c = canvas(S), ctx = c.getContext('2d'), hc = canvas(S), H = hc.getContext('2d'), random = rng(seed), rows = 4, rh = S / rows;
  ctx.fillStyle = color; ctx.fillRect(0, 0, S, S); H.fillStyle = '#b0b0b0'; H.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) { const t = random(); ctx.fillStyle = t < 0.4 ? `rgba(70,68,64,${0.04 + random() * 0.1})` : t < 0.8 ? `rgba(255,255,255,${0.08 + random() * 0.16})` : `rgba(160,130,108,${0.04 + random() * 0.08})`; ctx.fillRect(random() * S, random() * S, 1 + random() * 1.4, 1 + random() * 1.4); }
  for (let r = 0; r < rows; r++) { const y = r * rh, g = ctx.createLinearGradient(0, y, 0, y + rh); g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(70,64,58,0.14)'); ctx.fillStyle = g; ctx.fillRect(0, y, S, rh);
    ctx.fillStyle = 'rgba(80,76,70,0.4)'; ctx.fillRect(0, y, S, 1.2); H.fillStyle = '#505050'; H.fillRect(0, y, S, 2);
    for (let x = (r % 2) * 64 + random() * 20; x < S; x += 120 + random() * 30) { ctx.fillStyle = 'rgba(80,76,70,0.4)'; ctx.fillRect(x, y, 1.2, rh); H.fillStyle = '#505050'; H.fillRect(x, y, 2, rh); } }
  for (let i = 0; i < 22; i++) { const x = random() * S, y = random() * S, len = 40 + random() * 120, g = ctx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(70,66,60,${0.05 + random() * 0.08})`); g.addColorStop(1, 'rgba(70,66,60,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 2 + random() * 6, len); }
  const texture = toTexture(c); texture.anisotropy = 8; texture.userData.normal = reliefNormal(hc, 1.0);
  return texture;
}

// Copper that has stood in the weather: green verdigris, paler where the rain runs, with brown and dark patches where it has not yet turned, and the
// standing seams of the sheets. The picture covers 2.4 m × 2.4 m.
export function patinaTexture(color, seed = 71) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), hc = canvas(S), H = hc.getContext('2d'), random = rng(seed);
  ctx.fillStyle = color; ctx.fillRect(0, 0, S, S); H.fillStyle = '#808080'; H.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { const x = random() * S, y = random() * S, r = 10 + random() * 46, t = random(), g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, t < 0.5 ? `rgba(190,226,208,${0.16 + random() * 0.2})` : t < 0.8 ? `rgba(40,70,60,${0.14 + random() * 0.18})` : `rgba(110,78,52,${0.14 + random() * 0.2})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 60; i++) { const x = random() * S, y = random() * S, len = 40 + random() * 150, g = ctx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(206,236,220,${0.12 + random() * 0.16})`); g.addColorStop(1, 'rgba(206,236,220,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 2 + random() * 5, len); }
  for (let x = 0; x < S; x += 43) { ctx.fillStyle = 'rgba(20,40,34,0.4)'; ctx.fillRect(x, 0, 1.5, S); ctx.fillStyle = 'rgba(220,240,230,0.22)'; ctx.fillRect(x + 2, 0, 1.5, S); H.fillStyle = '#e8e8e8'; H.fillRect(x, 0, 4, S); }
  speckle(ctx, S, S, random, 0.07, 900);
  const texture = toTexture(c); texture.anisotropy = 8; texture.userData.normal = reliefNormal(hc, 1.6);
  return texture;
}

// Plastered wall (shikkui): never one flat white. A faint mottling, hair-fine cracks, and grey rain marks running down from the top. 2.4 m × 2.4 m.
export function plasterTexture(color, seed = 73) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = color; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { const x = random() * S, y = random() * S, r = 20 + random() * 60, g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, random() < 0.5 ? `rgba(120,116,108,${0.012 + random() * 0.025})` : `rgba(255,255,255,${0.05 + random() * 0.07})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 34; i++) { const x = random() * S, len = 50 + random() * 170, g = ctx.createLinearGradient(0, S, 0, S - len); g.addColorStop(0, `rgba(96,96,92,${0.025 + random() * 0.045})`); g.addColorStop(1, 'rgba(96,96,92,0)'); ctx.fillStyle = g; ctx.fillRect(x, S - len, 2 + random() * 8, len); }   // (the bottom of the picture is the top of the wall)
  ctx.strokeStyle = 'rgba(90,88,84,0.18)'; ctx.lineWidth = 0.6; for (let i = 0; i < 7; i++) { let x = random() * S, y = random() * S; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (random() - 0.5) * 18; y += 6 + random() * 14; ctx.lineTo(x, y); } ctx.stroke(); }
  speckle(ctx, S, S, random, 0.03, 500);
  return toTexture(c);
}

// Dirt laid over a wall, as a see-through picture: 'ground' is the splash and soot that darkens the foot of a wall and fades upward; 'drip' is the
// streaking that hangs below a ledge, a sill or a cornice and fades downward.
export function grimeTexture(kind, seed = 79) {
  const W = 256, Hh = 128, c = canvas(W, Hh), ctx = c.getContext('2d'), random = rng(seed + kind.length);
  if (kind === 'ground') { const g = ctx.createLinearGradient(0, Hh, 0, 0); g.addColorStop(0, 'rgba(38,34,30,0.55)'); g.addColorStop(0.35, 'rgba(38,34,30,0.2)'); g.addColorStop(1, 'rgba(38,34,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 50; i++) { const x = random() * W, h = 20 + random() * 70, g2 = ctx.createLinearGradient(0, Hh, 0, Hh - h); g2.addColorStop(0, `rgba(30,34,26,${0.12 + random() * 0.2})`); g2.addColorStop(1, 'rgba(30,34,26,0)'); ctx.fillStyle = g2; ctx.fillRect(x, Hh - h, 3 + random() * 14, h); } }
  else if (kind === 'eave') { const g = ctx.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, 'rgba(70,72,74,0.16)'); g.addColorStop(0.3, 'rgba(70,72,74,0.05)'); g.addColorStop(1, 'rgba(70,72,74,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);   // the faint grey under the eaves of a white wall
    for (let i = 0; i < 26; i++) { const x = random() * W, h = 30 + random() * 80, g2 = ctx.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, `rgba(60,62,64,${0.05 + random() * 0.08})`); g2.addColorStop(1, 'rgba(60,62,64,0)'); ctx.fillStyle = g2; ctx.fillRect(x, 0, 1.5 + random() * 5, h); } }
  else if (kind === 'sill' || kind === 'cope') {   // the stain under a window sill or a coping: rain carries the dust off the ledge and down the wall, in runs of unequal length, darkest at the top
    const k = kind === 'sill' ? 0.75 : 1, g = ctx.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, `rgba(40,37,33,${0.2 * k})`); g.addColorStop(0.18, `rgba(40,37,33,${0.07 * k})`); g.addColorStop(0.6, 'rgba(40,37,33,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 44; i++) { const x = random() * W, w = 3 + random() * 9, h = 14 + random() * random() * 100, al = (0.04 + random() * 0.1) * k;   // (each run is soft at its edges: a wide faint one with a narrower one inside it — hard lines read as scratches)
      for (const [f, a2] of [[1, al * 0.6], [0.45, al]]) { const g2 = ctx.createLinearGradient(0, 0, 0, h * (f < 1 ? 0.8 : 1)); g2.addColorStop(0, `rgba(34,31,27,${a2})`); g2.addColorStop(1, 'rgba(34,31,27,0)'); ctx.fillStyle = g2; for (const dx of [-W, 0, W]) ctx.fillRect(x + dx + w * (1 - f) / 2, 0, w * f, h); } }
    for (let i = 0; i < 10; i++) { const x = random() * W, w = 8 + random() * 22, h = 20 + random() * 50, g2 = ctx.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, `rgba(52,58,44,${0.07 * k})`); g2.addColorStop(1, 'rgba(52,58,44,0)'); ctx.fillStyle = g2; for (const dx of [-W, 0, W]) ctx.fillRect(x + dx, 0, w, h); } }
  else { const g = ctx.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, 'rgba(34,30,28,0.34)'); g.addColorStop(0.25, 'rgba(34,30,28,0.1)'); g.addColorStop(1, 'rgba(34,30,28,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 46; i++) { const x = random() * W, h = 30 + random() * 96, g2 = ctx.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, `rgba(28,26,24,${0.14 + random() * 0.24})`); g2.addColorStop(1, 'rgba(28,26,24,0)'); ctx.fillStyle = g2; ctx.fillRect(x, 0, 1.5 + random() * 6, h); } }
  if (kind === 'sill' || kind === 'cope') { const t2 = canvas(W, Hh), x2 = t2.getContext('2d'); x2.filter = 'blur(1.8px)'; for (const dx of [-W, 0, W]) x2.drawImage(c, dx, 0); ctx.clearRect(0, 0, W, Hh); ctx.drawImage(t2, 0, 0); }   // (seen close under a lamp the runs were hard-edged bars: water does not rule lines)
  const texture = toTexture(c); texture.wrapT = THREE.ClampToEdgeWrapping; return texture;
}

export function waterTexture(color, seed = 7) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = color; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) {
    const x = random() * S, y = random() * S, w = 14 + random() * 46;
    ctx.strokeStyle = random() < 0.6 ? `rgba(255,255,255,${0.05 + random() * 0.13})` : `rgba(0,30,50,${0.05 + random() * 0.10})`;
    ctx.lineWidth = 1 + random() * 1.6;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.quadraticCurveTo(x + dx + w / 2, y + dy - 3 - random() * 3, x + dx + w, y + dy); ctx.stroke(); }
  }
  return toTexture(c);
}
export function skyTexture(top, horizon, clouds = 8, { cloudColor = '#ffffff', stars = false, seed = 3 } = {}) {
  const w = 1024, h = 512, c = canvas(w, h), ctx = c.getContext('2d'), random = rng(seed);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top); g.addColorStop(0.5, horizon); g.addColorStop(1, horizon);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (stars) for (let i = 0; i < 500; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + random() * 0.7})`; const r = random() < 0.9 ? 1 : 2; ctx.fillRect(random() * w, random() * h * 0.46, r, r); }
  const rgb = new THREE.Color(cloudColor).getStyle().slice(4, -1);
  for (let i = 0; i < clouds; i++) {
    const cx = random() * w, cy = h * (0.16 + random() * 0.27), scale = 0.6 + random() * 0.9;
    for (let k = 0; k < 9; k++) {
      const x = cx + (random() - 0.5) * 150 * scale, y = cy + (random() - 0.5) * 22 * scale, r = (22 + random() * 36) * scale;
      for (const dx of [-w, 0, w]) {
        const blob = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        blob.addColorStop(0, `rgba(${rgb},0.75)`); blob.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = blob; ctx.beginPath(); ctx.ellipse(x + dx, y, r * 1.5, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// small repeating patterns for the ground (paving, grass and so on)
// Timber that has stood out of doors: the grain in long streaks, a few knots and checks, the colour uneven where rain and sun have reached it.
// (Paint on timber, the vermilion of a shrine, weathers the same way: it is this picture in that colour.)
export function timberTexture(base = '#4a362a') {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(base.charCodeAt(1) * 31 + base.charCodeAt(3) * 7 + 5);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) { ctx.fillStyle = shade(base, (random() - 0.5) * 0.22); ctx.globalAlpha = 0.35; const x = random() * S, w = 4 + random() * 22; ctx.fillRect(x, 0, w, S); ctx.fillRect(x - S, 0, w, S); }   // boards and broad bands of tone
  ctx.globalAlpha = 1;
  for (let i = 0; i < 150; i++) { const x = random() * S, y = random() * S, len = 30 + random() * 160; ctx.strokeStyle = random() < 0.7 ? 'rgba(0,0,0,0.13)' : 'rgba(255,240,215,0.09)'; ctx.lineWidth = 0.6 + random() * 0.9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + (random() - 0.5) * 3, y + len * 0.3, x + (random() - 0.5) * 3, y + len * 0.7, x + (random() - 0.5) * 2, y + len); ctx.stroke(); }                      // the grain
  for (let i = 0; i < 5; i++) { const x = random() * S, y = random() * S, r = 2 + random() * 3; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r * 2.4, 0, 0, 6.283); ctx.stroke(); }   // knots
  for (let i = 0; i < 14; i++) { const x = random() * S, y = random() * S; ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (random() - 0.5) * 2, y + 12 + random() * 40); ctx.stroke(); }                                    // checks
  for (let i = 0; i < 12; i++) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1), pale = random() < 0.5; g.addColorStop(0, pale ? 'rgba(225,215,195,0.14)' : 'rgba(20,14,10,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(random() * S, random() * S); ctx.scale(20 + random() * 50, 30 + random() * 70); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore(); }                                             // weathering
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Gold leaf: laid in squares a hand's breadth across, each a slightly different tone, with the faint lines where the sheets overlap.
export function goldLeafTexture(base = '#d8a82c') {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(733), n = 8, q = S / n;
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { ctx.fillStyle = shade(base, (random() - 0.5) * 0.16); ctx.fillRect(i * q, j * q, q, q); if (random() < 0.3) { ctx.fillStyle = 'rgba(255,240,170,0.10)'; ctx.fillRect(i * q + random() * q * 0.5, j * q + random() * q * 0.5, q * 0.4, q * 0.3); } }
  ctx.strokeStyle = 'rgba(90,60,10,0.20)'; ctx.lineWidth = 1; for (let i = 0; i <= n; i++) { ctx.beginPath(); ctx.moveTo(i * q + 0.5, 0); ctx.lineTo(i * q + 0.5, S); ctx.moveTo(0, i * q + 0.5); ctx.lineTo(S, i * q + 0.5); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 8; return t;
}

export function groundPattern(kind, base, joint, seed = 5, S = 64, relief = false) {
  // S: picture size in pixels. The ground painter uses the small default; bridge decks ask for a larger one, which stays sharp up close.
  const k = S / 64, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  if (kind === 'paving') {
    // Paving blocks laid in running bond (four across and eight up the tile). No two blocks are quite the same tone, a few are stained, and the joints are thin and dark.
    const bw = S / 4, bh = S / 8, j = Math.max(1, S / 96);
    for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
      const x = col * bw + (row % 2) * bw / 2, y = row * bh, t = random();
      ctx.fillStyle = t < 0.08 ? 'rgba(0,0,0,0.10)' : t < 0.5 ? `rgba(0,0,0,${(t * 0.09).toFixed(3)})` : `rgba(255,255,255,${((t - 0.5) * 0.14).toFixed(3)})`;
      for (const dx of [0, S]) ctx.fillRect(x + dx + j / 2, y + j / 2, bw - j, bh - j);
    }
    ctx.fillStyle = joint;
    for (let row = 0; row < 8; row++) { ctx.fillRect(0, row * bh, S, j); for (let col = 0; col < 4; col++) ctx.fillRect((col * bw + (row % 2) * bw / 2) % S, row * bh, j, bh); }
    if(relief){
      // Contact shade is part of the paving even in light from an overcast
      // sky. Wrap each staggered row so that the half-block has no seam.
      const rngEdge=rng(seed*93);
      for(let row=0;row<8;row++)for(let col=0;col<4;col++){
        const bx=col*bw+(row%2)*bw*.5, y=row*bh;
        const wear=.75+.45*rngEdge(), pit=rngEdge()*bw*.85;
        for(const x of [bx,bx-S]){
          ctx.fillStyle='rgba(22,22,19,.19)';
          ctx.fillRect(x,y,bw,j);ctx.fillRect(x,y+j,j,bh-j);
          ctx.fillStyle='rgba(251,247,234,.21)';
          ctx.fillRect(x+j,y+j,bw-j,j*.65*wear);
          ctx.fillRect(x+j,y+j,j*.57*wear,bh-j);
          ctx.fillStyle='rgba(40,33,29,.15)';
          ctx.fillRect(x+j,y+bh-j*.72,bw-j,j*.72);
          ctx.fillRect(x+bw-j*.63,y+j,j*.63,bh-j);
          ctx.fillRect(x+pit,y+bh-j*1.12,j*1.5,j*1.12);
        }
      }
    }
    speckle(ctx, S, S, random, relief ? .092 : .05, 160 * k * k);
  } else if (kind === 'steps') {
    ctx.fillStyle = joint; for (let y = 0; y < S; y += 8 * k) ctx.fillRect(0, y, S, 2 * k);
  } else if (kind === 'grass' && relief) {
    // The old coarse, high contrast squares survived the close-up pass.
    // Use low-contrast fibres and reserve most contrast for the scan.
    for(let i=0;i<420*k*k;i++){
      const x=random()*S,y=random()*S;
      ctx.fillStyle=random()>.52?'rgba(26,63,31,.053)':'rgba(228,226,151,.044)';
      ctx.fillRect(x,y,.6*k,1.3*k);
    }
  } else if (kind === 'grass') {
    for (let i = 0; i < 260 * k * k; i++) { ctx.fillStyle = random() < 0.5 ? 'rgba(40,90,30,0.16)' : 'rgba(210,235,150,0.14)'; ctx.fillRect(random() * S, random() * S, 2, 3); }
  } else speckle(ctx, S, S, random, kind === 'asphalt' ? 0.07 : 0.06, 240 * k * k);
  if (relief && (kind==='paving' || kind==='soil' || kind==='gravel'))
    grain(ctx,S,kind==='paving' ? 'stone' : kind);
  return c;
}

// Foliage pattern: small white-to-grey brush marks, multiplied onto the vertex colours.
// One leaf cluster card (transparent around it). Many stand on the foliage surface to break up the outline of a crown.
export function leafCardTexture(seed = 23) {
  // A spray of leaves: many small pointed leaves, each with a lighter midrib and a darker edge on one side, the ones behind darker than the ones in
  // front. (It was 46 big plain ovals, which read as flat discs when a branch hung near the camera.)
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  for (let i = 0; i < 120; i++) {
    const a = random() * Math.PI * 2, d = Math.sqrt(random()) * S * 0.4, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, r = 11 + random() * 8, depth = i / 120, tone = Math.floor(182 + depth * 48 + random() * 25);   // (kept light and even: dark leaves and dark outlines showed as grain on the blossom from a distance)
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + (random() - 0.5) * 1.6);
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 0.62, r, 0); ctx.quadraticCurveTo(0, r * 0.62, -r, 0); ctx.closePath();
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, r * 0.62, r, 0); ctx.lineTo(-r, 0); ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
    ctx.restore();
  }
  const t = toTexture(c, { repeat: false });
  return t;
}
function reliefNormal(heightCanvas, strength = 3) {                     // makes a normal map from a grey height picture
  const R = heightCanvas.width, h = heightCanvas.getContext('2d').getImageData(0, 0, R, R).data, out = canvas(R), octx = out.getContext('2d'), img = octx.createImageData(R, R);
  const at = (x, y) => h[(((y + R) % R) * R + (x + R) % R) * 4];
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) {
    const i = (y * R + x) * 4, dx = (at(x + 1, y) - at(x - 1, y)) / 255 * strength, dy = (at(x, y + 1) - at(x, y - 1)) / 255 * strength, len = Math.hypot(dx, dy, 1);
    img.data[i] = (-dx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  const tx = new THREE.CanvasTexture(out); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8;
  return tx;
}

export function foliageTexture(seed = 11) {
  const S = 256, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = '#e4e4e4'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const x = random() * S, y = random() * S, r = 4 + random() * 9, tone = random();
    ctx.fillStyle = tone < 0.4 ? `rgba(150,150,150,${0.2 + random() * 0.25})` : `rgba(255,255,255,${0.3 + random() * 0.45})`;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, r, r * 0.55, random() * Math.PI, 0, Math.PI * 2); ctx.fill(); }
  }
  return toTexture(c);
}

// Backdrop band: far mountains, nearer hills and a skyline, drawn in brightness only (the colour is the sky's horizon colour multiplied in; the farther, the closer to the sky's brightness).
// It joins up once round. At the bottom, haze hides the edge of the ground.
export function backdropTexture(seed = 1) {
  const W = 2048, Hh = 512, c = canvas(W, Hh), ctx = c.getContext('2d'), random = rng(Math.floor(seed) + 11);
  const ridge = (base, amp, parts) => { const waves = parts.map(n => [n, random() * 6.283, 0.4 + random() * 0.6]); return x => { let v = 0, sum = 0; for (const [n, ph, a] of waves) { v += Math.sin(x / W * 6.283 * n + ph) * a; sum += a; } return base + amp * v / sum; }; };
  const fillUnder = (f, lum, alpha) => { ctx.fillStyle = `rgba(${lum},${lum},${Math.min(255, lum + 6)},${alpha})`; ctx.beginPath(); ctx.moveTo(0, Hh); for (let x = 0; x <= W; x += 4) ctx.lineTo(x, Hh * (1 - f(x))); ctx.lineTo(W, Hh); ctx.fill(); };
  fillUnder(ridge(0.50, 0.13, [2, 3, 5, 9, 17]), 205, 0.9);                    // far mountains
  fillUnder(ridge(0.36, 0.08, [3, 4, 7, 13, 24]), 178, 0.95);                  // nearer hills
  ctx.fillStyle = 'rgba(152,154,160,1)';                                       // skyline
  // a low line of roofs, small and far (a block of these is a few metres wide out there, not a slab), with a slim tower now and then
  for (let x = 0; x < W;) { const w = 2 + random() * 5, h = Hh * (0.2 + random() * 0.028 + (random() < 0.035 ? 0.03 + random() * 0.05 : 0)); ctx.fillRect(x, Hh - h, w + 0.6, h); x += w; }
  { const trees = ridge(0.205, 0.012, [40, 67, 111, 173]); ctx.fillStyle = 'rgba(138,146,140,0.9)'; ctx.beginPath(); ctx.moveTo(0, Hh); for (let x = 0; x <= W; x += 2) ctx.lineTo(x, Hh * (1 - trees(x))); ctx.lineTo(W, Hh); ctx.fill(); }   // and the tree line in front of them
  const haze = ctx.createLinearGradient(0, Hh * 0.62, 0, Hh * 0.86); haze.addColorStop(0, 'rgba(238,240,244,0)'); haze.addColorStop(1, 'rgba(238,240,244,1)');
  ctx.fillStyle = haze; ctx.fillRect(0, Hh * 0.62, W, Hh * 0.38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// Blend two '#rrggbb' colours (t = 0 gives the first)
function mix(a, b, t) {
  const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// Bark: long uneven vertical ridges and furrows, with a few knots. Grey, because the trunk's own colour comes from the mesh.
export function barkTexture(seed = 23, detailed = false) {
  if(detailed){
    const c=canvas(256),ctx=c.getContext('2d'),a=ctx.createImageData(256,256),raw=atob(barkRelief);
    for(let i=0;i<raw.length;i++){
      const v=raw.charCodeAt(i),j=i*4;
      a.data[j]=v+3;a.data[j+1]=v;a.data[j+2]=v-4;a.data[j+3]=255;
    }
    ctx.putImageData(a,0,0);
    const t=toTexture(c);t.repeat.set(2,1.5);return t;
  }
  const S = 128, c = canvas(S), ctx = c.getContext('2d'), random = rng(seed);
  ctx.fillStyle = '#f2f2f2'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const x = random() * S, w = 1 + random() * 2.5, y0 = random() * S, len = 30 + random() * 90, dark = random() < 0.62;
    ctx.fillStyle = dark ? `rgba(70,62,54,${0.1 + random() * 0.14})` : `rgba(255,255,255,${0.2 + random() * 0.2})`;
    for (let y = 0; y < len; y += 4) { const xx = x + Math.sin((y0 + y) * 0.07 + i) * 1.6; for (const dy of [-S, 0, S]) for (const dx of [-S, 0, S]) ctx.fillRect(xx + dx, ((y0 + y) % S) + dy, w, 4.5); }
  }
  for (let i = 0; i < 5; i++) { const x = random() * S, y = random() * S; ctx.fillStyle = 'rgba(60,52,46,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, 5, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(240,236,228,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, 2.4, 1.3, 0, 0, 7); ctx.fill(); }
  const t = toTexture(c); t.repeat.set(2, 1.5); return t;
}

// What is seen through the windows: sixteen rooms in one picture (4 × 4, each 512 px), drawn at a far higher resolution than a wall tile, so that a
// window looked at from the street shows curtains with folds, the slats of a blind, a plant on the sill, the lights of an office ceiling — not a blur.
// buildings.js sets one of these behind the glass of each window (0–7 homes, 8–11 offices, 12–15 small or odd windows).
export function windowAtlasTexture() {
  const N = 512, c = canvas(N * 4), ctx = c.getContext('2d'), random = rng(4711);
  const room = (top, bottom) => { const g = ctx.createLinearGradient(0, 0, 0, N); g.addColorStop(0, top); g.addColorStop(1, bottom); ctx.fillStyle = g; ctx.fillRect(0, 0, N, N); };
  const folds = (x0, x1, color, { y0 = 0, y1 = N, pitch = 26, sheer = 1 } = {}) => {              // a hanging curtain: each fold catches the light on one side and shades the other
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip(); ctx.globalAlpha = sheer; ctx.fillStyle = color; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha = 1;
    for (let x = x0; x < x1; ) { const w = pitch * (0.7 + random() * 0.7), g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, `rgba(0,0,0,${0.20 * sheer})`); g.addColorStop(0.3, `rgba(255,255,255,${0.20 * sheer})`); g.addColorStop(0.62, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.26 * sheer})`);
      ctx.fillStyle = g; ctx.fillRect(x, y0, w, y1 - y0); x += w; }
    ctx.fillStyle = `rgba(0,0,0,${0.22 * sheer})`; ctx.fillRect(x0, y1 - 7, x1 - x0, 2); ctx.restore();
  };
  const rail = (color = '#cfd2d2') => { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, N, 15); ctx.fillStyle = color; ctx.fillRect(0, 3, N, 6); for (let x = 9; x < N; x += 26) { ctx.fillStyle = '#8f9496'; ctx.fillRect(x, 8, 3, 6); } };
  const slats = (y1, color, pitch = 13) => { for (let y = 0; y < y1; y += pitch) { const g = ctx.createLinearGradient(0, y, 0, y + pitch); g.addColorStop(0, shade(color, 0.12)); g.addColorStop(0.7, color); g.addColorStop(0.72, shade(color, -0.42)); g.addColorStop(1, shade(color, -0.3)); ctx.fillStyle = g; ctx.fillRect(0, y, N, pitch); }
    ctx.fillStyle = shade(color, -0.2); ctx.fillRect(0, y1 - 3, N, 9); for (const x of [N * 0.2, N * 0.8]) { ctx.fillStyle = 'rgba(60,60,60,0.5)'; ctx.fillRect(x, 0, 2, y1); } ctx.fillStyle = '#e9e9e4'; ctx.fillRect(N - 34, 0, 2, Math.min(N, y1 + 90)); ctx.fillRect(N - 37, Math.min(N, y1 + 90), 8, 14); };
  const plant = (x, y, s, leaf = '#3f7a45') => { ctx.fillStyle = '#b5623f'; ctx.beginPath(); ctx.moveTo(x - 20 * s, y - 34 * s); ctx.lineTo(x + 20 * s, y - 34 * s); ctx.lineTo(x + 15 * s, y); ctx.lineTo(x - 15 * s, y); ctx.fill(); ctx.fillStyle = '#8f4a2e'; ctx.fillRect(x - 22 * s, y - 38 * s, 44 * s, 7 * s);
    for (let k = 0; k < 11; k++) { const a = -Math.PI * (0.08 + 0.84 * k / 10), l = (46 + random() * 34) * s; ctx.strokeStyle = k % 2 ? leaf : shade(leaf, 0.25); ctx.lineWidth = 7 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - 36 * s); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y - 36 * s + Math.sin(a) * l * 1.1, x + Math.cos(a) * l, y - 36 * s + Math.sin(a) * l * 0.8); ctx.stroke(); } };
  const lamp = (x, y, r) => { const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, 'rgba(255,226,170,0.95)'); g.addColorStop(0.35, 'rgba(255,205,130,0.35)'); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  const sillShade = () => { const g = ctx.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, N, 60); const s = ctx.createLinearGradient(0, 0, 50, 0); s.addColorStop(0, 'rgba(0,0,0,0.3)'); s.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = s; ctx.fillRect(0, 0, 50, N); };
  const cells = [
    () => { room('#3b4046', '#565b5c'); lamp(330, 190, 190); folds(0, N, '#f4f2ea', { sheer: 0.78, pitch: 20 }); ctx.fillStyle = 'rgba(255,255,255,0.22)'; for (let y = 30; y < N; y += 22) for (let x = (y / 22 % 2) * 11; x < N; x += 22) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill(); } rail(); },                 // 0 lace curtains closed
    () => { room('#2c3136', '#4b4f4c'); ctx.fillStyle = '#5b4a3a'; ctx.fillRect(150, 300, 230, 212); ctx.fillStyle = '#6d5a47'; ctx.fillRect(150, 300, 230, 10); ctx.fillStyle = '#c9b8a0'; ctx.fillRect(250, 215, 16, 85); ctx.fillStyle = '#e9d9b0'; ctx.beginPath(); ctx.moveTo(222, 215); ctx.lineTo(294, 215); ctx.lineTo(278, 160); ctx.lineTo(238, 160); ctx.fill(); lamp(258, 190, 170);
      ctx.fillStyle = '#7d8b96'; ctx.fillRect(300, 120, 70, 54); ctx.fillStyle = '#a9b8a0'; ctx.fillRect(306, 126, 58, 42); folds(0, 118, '#d8c7a3'); folds(N - 124, N, '#d8c7a3'); ctx.fillStyle = '#b39b6e'; ctx.fillRect(60, 250, 62, 9); ctx.fillRect(N - 124, 250, 62, 9); rail(); },                                  // 1 curtains drawn back, a lamp on a sideboard
    () => { room('#55514a', '#55514a'); folds(0, N / 2 + 6, '#f1eee6', { pitch: 30 }); folds(N / 2 - 6, N, '#f1eee6', { pitch: 30 }); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(N / 2 - 2, 0, 4, N); rail(); },                                                      // 2 curtains closed (takes the colour given to it)
    () => { room('#2e3438', '#4d5350'); lamp(140, 330, 150); ctx.fillStyle = '#6a5b4a'; ctx.fillRect(0, 470, N, 42); plant(380, 474, 1.25); plant(120, 474, 0.8, '#5c8a3c'); ctx.fillStyle = '#efece2'; ctx.fillRect(0, 0, N, 250); ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let y = 0; y < 250; y += 5) ctx.fillRect(0, y, N, 1);
      ctx.fillStyle = '#cfcbbd'; ctx.fillRect(0, 244, N, 12); ctx.fillStyle = '#e9e9e4'; ctx.fillRect(N / 2, 256, 2, 60); ctx.beginPath(); ctx.arc(N / 2 + 1, 322, 7, 0, 7); ctx.fill(); },                                                                                    // 3 roller blind half down, plants on the sill
    () => { ctx.fillStyle = '#f3ecd9'; ctx.fillRect(0, 0, N, N); const g = ctx.createRadialGradient(300, 260, 20, 300, 260, 330); g.addColorStop(0, 'rgba(255,236,190,0.55)'); g.addColorStop(1, 'rgba(120,100,70,0.25)'); ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
      ctx.fillStyle = '#6b4a2f'; for (let x = 0; x <= N; x += 64) ctx.fillRect(x - (x % 256 === 0 ? 5 : 2), 0, x % 256 === 0 ? 10 : 4, N); for (let y = 0; y <= N; y += 73) ctx.fillRect(0, y - 2, N, 4); ctx.fillRect(0, 370, N, 9); ctx.fillStyle = '#7a5636'; ctx.fillRect(0, 379, N, 133); ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 20; x < N; x += 40) ctx.fillRect(x, 379, 2, 133); },   // 4 paper screens
    () => { room('#2f3539', '#51554f'); ctx.fillStyle = '#6d5f50'; ctx.fillRect(0, 458, N, 54); ctx.fillStyle = '#2a2623'; ctx.beginPath(); ctx.ellipse(300, 430, 62, 34, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(352, 392, 25, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(334, 378); ctx.lineTo(338, 352); ctx.lineTo(352, 372); ctx.fill(); ctx.beginPath(); ctx.moveTo(356, 370); ctx.lineTo(372, 352); ctx.lineTo(374, 380); ctx.fill();
      ctx.strokeStyle = '#2a2623'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(244, 440); ctx.quadraticCurveTo(196, 452, 204, 404); ctx.stroke(); ctx.fillStyle = '#d9c36a'; ctx.fillRect(343, 388, 5, 3); ctx.fillRect(357, 388, 5, 3); folds(0, 210, '#b9c7b0'); ctx.fillStyle = '#93a48a'; ctx.fillRect(150, 268, 62, 9); rail(); },                         // 5 one curtain tied back, and the cat on the sill
    () => { room('#2a2e33', '#3f4345'); for (let r = 0; r < 4; r++) { ctx.fillStyle = '#5a4635'; ctx.fillRect(60, 80 + r * 104, 400, 8); for (let x = 68; x < 452; ) { const w = 10 + random() * 16, h = 62 + random() * 26; ctx.fillStyle = ['#8a3b33', '#2f5a7a', '#c9b37a', '#3d6b4f', '#d8d3c4', '#6a4a7a', '#b5623f'][Math.floor(random() * 7)]; ctx.fillRect(x, 80 + r * 104 - h, w, h); x += w + 1; } } lamp(256, 40, 200); folds(0, 70, '#8f9aa6'); folds(N - 70, N, '#8f9aa6'); rail(); },   // 6 a wall of books
    () => { room('#33383c', '#4a4e4c'); lamp(256, 420, 180); slats(N, '#e6e3d8', 15); },                                                                                                                                                                         // 7 a slatted blind, closed
    () => { room('#3a4046', '#4f5558'); slats(N, '#e9e9e4', 12); },                                                                                                                                                                                              // 8 office blind, down
    () => { room('#39414a', '#59636a'); for (let k = 0; k < 4; k++) { const y = 40 + k * 44, w = 150 - k * 22; for (const x of [130, 380]) { ctx.fillStyle = '#f4f7f2'; ctx.fillRect(x - w / 2, y, w, 9 - k); lamp(x, y + 4, 60 - k * 8); } }
      ctx.fillStyle = '#7b848a'; ctx.fillRect(0, 372, N, 140); ctx.fillStyle = '#939ca1'; ctx.fillRect(0, 372, N, 7); for (const x of [90, 250, 410]) { ctx.fillStyle = '#23282c'; ctx.fillRect(x - 38, 316, 76, 50); ctx.fillStyle = '#7fb0d6'; ctx.fillRect(x - 33, 321, 66, 40); ctx.fillStyle = '#23282c'; ctx.fillRect(x - 5, 366, 10, 8); } },                                  // 9 an office: ceiling lights, desks, screens
    () => { room('#414a52', '#5c666c'); for (let k = 0; k < 5; k++) { const y = 30 + k * 38; ctx.fillStyle = '#eef2ee'; ctx.fillRect(40, y, N - 80, 7); } lamp(256, 90, 260); ctx.fillStyle = '#8a9297'; ctx.fillRect(0, 330, N, 182); ctx.fillStyle = '#a3abaf'; ctx.fillRect(0, 330, N, 6); ctx.fillStyle = '#5d666b'; ctx.fillRect(200, 250, 110, 80); plant(440, 512, 1.5, '#3d6b4f');
      ctx.fillStyle = '#e9e9e4'; ctx.fillRect(0, 0, N, 96); ctx.fillStyle = 'rgba(0,0,0,0.1)'; for (let y = 0; y < 96; y += 12) ctx.fillRect(0, y + 10, N, 2); ctx.fillStyle = '#cfcfc8'; ctx.fillRect(0, 92, N, 8); },                                                       // 10 an open office, blind a quarter down
    () => { room('#3d444a', '#565d60'); for (let x = 0; x < N; x += 30) { const g = ctx.createLinearGradient(x, 0, x + 30, 0); g.addColorStop(0, '#f0eee6'); g.addColorStop(0.75, '#d6d3c8'); g.addColorStop(0.8, '#8d8a80'); g.addColorStop(1, '#bdbab0'); ctx.fillStyle = g; ctx.fillRect(x, 0, 30, N); } ctx.fillStyle = '#c9c7bd'; ctx.fillRect(0, 0, N, 14); },      // 11 vertical blinds
    () => { ctx.fillStyle = '#c9d6dc'; ctx.fillRect(0, 0, N, N); for (let k = 0; k < 2600; k++) { ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,140,150,0.18)'; ctx.fillRect(random() * N, random() * N, 3 + random() * 5, 3 + random() * 5); } const g = ctx.createRadialGradient(256, 300, 10, 256, 300, 300); g.addColorStop(0, 'rgba(255,240,200,0.4)'); g.addColorStop(1, 'rgba(60,80,90,0.25)'); ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
      for (const [x, w, h, col] of [[120, 34, 90, '#7fa7b8'], [170, 26, 70, '#e6e6e0'], [330, 30, 110, '#d99aa5']]) { ctx.fillStyle = col; ctx.globalAlpha = 0.45; ctx.fillRect(x, N - h, w, h); ctx.globalAlpha = 1; } },                                               // 12 frosted glass (a bathroom), bottles on the sill
    () => { room('#30353a', '#4a4f50'); for (const [x, y, w, h, col] of [[40, 300, 210, 212, '#b08a5a'], [270, 330, 200, 182, '#a37d50'], [90, 150, 190, 150, '#b99463'], [300, 200, 150, 130, '#ad8757']]) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y, w, 4); ctx.fillRect(x, y, 3, h); ctx.fillStyle = '#d9c9a0'; ctx.fillRect(x + w / 2 - 14, y, 28, h * 0.35); ctx.fillStyle = '#f1f1ec'; ctx.fillRect(x + 14, y + h - 44, 54, 30); } },   // 13 a storeroom: boxes against the glass
    () => { room('#2b3035', '#474c4c'); ctx.fillStyle = '#6a5b4a'; ctx.fillRect(0, 470, N, 42); plant(110, 474, 1.5); plant(270, 474, 1.0, '#5c8a3c'); plant(420, 474, 1.7, '#2f6b4a'); lamp(380, 150, 150); },                                                                // 14 a row of plants
    () => { room('#3a3f42', '#565a57'); ctx.fillStyle = '#6a5b4a'; ctx.fillRect(0, 430, N, 82); ctx.fillStyle = '#4a4038'; ctx.fillRect(60, 250, 180, 180); ctx.fillStyle = '#5d5248'; ctx.fillRect(60, 250, 180, 12); for (const y of [300, 350, 400]) { ctx.fillStyle = '#3a322c'; ctx.fillRect(66, y, 168, 3); }
      ctx.fillStyle = '#7d8b96'; ctx.fillRect(300, 120, 120, 84); ctx.fillStyle = '#a9b8a0'; ctx.fillRect(308, 128, 104, 68); ctx.fillStyle = '#8a7a66'; ctx.fillRect(290, 330, 190, 100); ctx.fillStyle = '#9c8b76'; ctx.fillRect(280, 318, 210, 16); lamp(130, 130, 150); folds(0, 56, '#c9d3d9'); folds(N - 56, N, '#c9d3d9'); rail(); },                                                                                                                              // 15 a dark room
  ];
  cells.forEach((draw, i) => { ctx.save(); ctx.translate((i % 4) * N, Math.floor(i / 4) * N); ctx.beginPath(); ctx.rect(0, 0, N, N); ctx.clip(); draw(); sillShade(); ctx.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
}

// What is seen through a shop window: eight shops in one picture (4 × 2, each 512 px) — a greengrocer, a florist, a bookshop, a café, an izakaya,
// a toy shop, a bakery and an office lobby — each with its shelves, goods, counter and lamps drawn sharply enough to be read from the pavement.
export function shopAtlasTexture() {
  const N = 512, c = canvas(N * 4, N * 5), ctx = c.getContext('2d'), random = rng(1907), pick = list => list[Math.floor(random() * list.length)];
  const back = (wall, floor, floorY = 440) => { const g = ctx.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, shade(wall, -0.25)); g.addColorStop(0.3, wall); g.addColorStop(1, shade(wall, -0.12)); ctx.fillStyle = g; ctx.fillRect(0, 0, N, floorY); ctx.fillStyle = floor; ctx.fillRect(0, floorY, N, N - floorY); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, floorY, N, 5); };
  const lamp = (x, y, r, a = 0.9) => { const g = ctx.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, `rgba(255,232,180,${a})`); g.addColorStop(0.35, `rgba(255,214,140,${a * 0.35})`); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  const pendant = (x, y, col = '#2b2b2b') => { ctx.fillStyle = '#1f1f1f'; ctx.fillRect(x - 1, 0, 2, y - 14); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x + 20, y); ctx.lineTo(x + 9, y - 16); ctx.lineTo(x - 9, y - 16); ctx.fill(); ctx.fillStyle = '#fff3cf'; ctx.fillRect(x - 15, y, 30, 3); lamp(x, y + 6, 100); };
  const shelves = (x, y, w, h, rows, palette, { board = '#7a5a3c', round = 0 } = {}) => { ctx.fillStyle = shade(board, -0.45); ctx.fillRect(x, y, w, h); const rh = h / rows;
    for (let r = 0; r < rows; r++) { const y1 = y + (r + 1) * rh; for (let px = x + 5; px < x + w - 8; ) { const pw = 9 + random() * 15, ph = rh * (0.45 + random() * 0.4), col = pick(palette); ctx.fillStyle = col;
        if (random() < round) { ctx.beginPath(); ctx.ellipse(px + pw / 2, y1 - 6 - ph / 2, pw / 2, ph / 2, 0, 0, 7); ctx.fill(); } else { ctx.fillRect(px, y1 - 6 - ph, pw, ph); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(px + 2, y1 - 6 - ph * 0.7, pw - 4, ph * 0.22); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(px + pw - 2, y1 - 6 - ph, 2, ph); }
        px += pw + 2; }
      ctx.fillStyle = board; ctx.fillRect(x, y1 - 6, w, 6); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y1, w, 3); }
    ctx.fillStyle = board; ctx.fillRect(x, y, 5, h); ctx.fillRect(x + w - 5, y, 5, h); ctx.fillRect(x, y, w, 5); };
  const crate = (x, y, w, h, fruit, wood = '#b08a5a') => { ctx.fillStyle = shade(wood, -0.3); ctx.fillRect(x, y, w, h); for (let r = 0; r < 2; r++) for (let px = x + 9; px < x + w - 6; px += 17) { ctx.fillStyle = shade(fruit, (random() - 0.5) * 0.3); ctx.beginPath(); ctx.arc(px + random() * 3, y + 9 + r * 13, 8.5, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(px - 2, y + 6 + r * 13, 2.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = wood; ctx.fillRect(x, y + h - 14, w, 14); ctx.fillRect(x, y, 4, h); ctx.fillRect(x + w - 4, y, 4, h); ctx.fillStyle = '#f6f3e6'; ctx.fillRect(x + w / 2 - 15, y + h - 26, 30, 17); ctx.fillStyle = '#b23a32'; ctx.fillRect(x + w / 2 - 10, y + h - 21, 20, 3); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x + w / 2 - 10, y + h - 15, 14, 2); };
  const card = (x, y, w, h, bg = '#f6f3e6', ink = '#2b2b2b') => { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = ink; for (let k = 0; k < Math.floor(h / 9); k++) ctx.fillRect(x + 4, y + 5 + k * 9, (w - 8) * (0.5 + random() * 0.5), 3); };
  const counter = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.fillStyle = shade(col, 0.3); ctx.fillRect(x - 4, y - 7, w + 8, 9); ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let px = x + 30; px < x + w; px += 46) ctx.fillRect(px, y + 4, 2, h - 4); };
  const pot = (x, y, s, leaf) => { ctx.fillStyle = '#6f7a80'; ctx.fillRect(x - 13 * s, y - 30 * s, 26 * s, 30 * s); for (let k = 0; k < 9; k++) { const a = -Math.PI * (0.1 + 0.8 * k / 8), l = (36 + random() * 30) * s; ctx.strokeStyle = k % 2 ? leaf : shade(leaf, 0.25); ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - 30 * s); ctx.lineTo(x + Math.cos(a) * l, y - 30 * s + Math.sin(a) * l); ctx.stroke(); } };
  const shops = [
    () => { back('#e9dfc6', '#9a8f7c'); for (const x of [128, 384]) pendant(x, 70, '#3d6b4f'); shelves(20, 110, 472, 150, 2, ['#d9772f', '#c8372b', '#7fa650', '#e3c94a', '#8a4a8f', '#d9a25a'], { round: 0.8, board: '#b08a5a' });
      card(40, 30, 120, 44, '#3d6b4f', '#f6f3e6'); card(350, 36, 110, 36, '#f6f3e6', '#b23a32'); crate(14, 300, 150, 140, '#e07b2a'); crate(180, 312, 150, 128, '#c93a30'); crate(346, 300, 152, 140, '#7fa650'); crate(96, 268, 120, 44, '#e3c94a'); crate(300, 270, 130, 44, '#8a4a8f'); },                         // 0 greengrocer
    () => { back('#f1ebe0', '#a7a094'); pendant(256, 60, '#d9d2c2'); shelves(300, 90, 190, 230, 3, ['#b5623f', '#6f7a80', '#d9d2c2'], { board: '#d9d2c2' }); for (let k = 0; k < 4; k++) pot(330 + k * 46, 168 + (k % 2) * 76, 0.55, '#4f8a4a');
      for (let b = 0; b < 6; b++) { const x = 46 + b * 76 - (b > 2 ? 190 : 0), y = b > 2 ? 440 : 388, col = ['#e2617f', '#f0c53a', '#e9e3f2', '#c0392b', '#e98a3a', '#9a6fd0'][b]; ctx.fillStyle = '#7d8a8f'; ctx.beginPath(); ctx.moveTo(x - 26, y - 62); ctx.lineTo(x + 26, y - 62); ctx.lineTo(x + 20, y); ctx.lineTo(x - 20, y); ctx.fill(); ctx.fillStyle = '#4f8a4a'; ctx.fillRect(x - 22, y - 96, 44, 36);
        for (let k = 0; k < 13; k++) { ctx.fillStyle = shade(col, (random() - 0.5) * 0.35); ctx.beginPath(); ctx.arc(x - 26 + random() * 52, y - 128 + random() * 48, 8 + random() * 5, 0, 7); ctx.fill(); } }
      card(30, 40, 150, 50, '#e2617f', '#ffffff'); },                                                                                                                                                                                                                         // 1 florist
    () => { back('#d9cdb4', '#8a7f6e'); for (const x of [110, 256, 402]) pendant(x, 50, '#6b4a2f'); const spines = ['#8a3b33', '#2f5a7a', '#c9b37a', '#3d6b4f', '#d8d3c4', '#6a4a7a', '#b5623f', '#2b2b2b', '#e3c94a'];
      shelves(10, 84, 150, 356, 5, spines); shelves(180, 84, 150, 250, 4, spines); shelves(350, 84, 152, 356, 5, spines); ctx.fillStyle = '#7a5a3c'; ctx.fillRect(176, 360, 160, 80); ctx.fillStyle = '#9a7650'; ctx.fillRect(170, 352, 172, 10);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = pick(spines); ctx.fillRect(184 + k * 30, 352 - 8 - k % 3 * 6, 26, 8 + k % 3 * 6); } card(196, 300, 60, 44, '#f6f3e6', '#b23a32'); },                                                                                          // 2 bookshop
    () => { back('#5a4334', '#3f3027'); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(40, 40, 250, 130); ctx.strokeStyle = '#efe9d9'; ctx.lineWidth = 2; for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.moveTo(56, 62 + k * 12); ctx.lineTo(56 + 60 + random() * 150, 62 + k * 12); ctx.stroke(); } for (const x of [360, 440]) pendant(x, 150, '#b8863a');
      counter(20, 290, 300, 150, '#7a5236'); ctx.fillStyle = '#b9bdbf'; ctx.fillRect(60, 226, 90, 58); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(70, 236, 30, 26); ctx.fillStyle = '#8d9294'; ctx.fillRect(110, 246, 30, 38); ctx.fillStyle = '#e9f0f2'; ctx.fillRect(180, 232, 120, 52); for (let k = 0; k < 4; k++) { ctx.fillStyle = ['#e9c9a0', '#c0392b', '#f1e3b5', '#7a4a2f'][k]; ctx.fillRect(190 + k * 27, 262, 20, 18); }
      for (const x of [380, 460]) { ctx.fillStyle = '#c9a26b'; ctx.fillRect(x - 34, 350, 68, 8); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x - 3, 358, 6, 82); ctx.fillStyle = '#e9e9e4'; ctx.fillRect(x - 12, 336, 12, 14); } },                                                         // 3 café
    () => { back('#6b4a2f', '#3a2c22'); for (let k = 0; k < 9; k++) { ctx.fillStyle = '#f3ecd9'; ctx.fillRect(22 + k * 52, 26, 30, 96); ctx.fillStyle = '#2b2b2b'; for (let j = 0; j < 5; j++) ctx.fillRect(30 + k * 52, 36 + j * 17, 14, 9); if (k % 3 === 0) { ctx.fillStyle = '#b23a32'; ctx.fillRect(22 + k * 52, 26, 30, 8); } }
      shelves(20, 140, 472, 120, 2, ['#3d6b4f', '#7a4a2f', '#d9d2c2', '#1f3a5a', '#c9b37a', '#5a2f2a'], { board: '#4a3222' }); counter(0, 320, N, 120, '#8a5f3a'); for (const x of [90, 256, 420]) { ctx.fillStyle = '#d1432f'; ctx.beginPath(); ctx.ellipse(x, 300, 26, 34, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x - 16, 262, 32, 6); ctx.fillRect(x - 16, 330, 32, 6); ctx.fillRect(x - 3, 284, 6, 30); lamp(x, 300, 90, 0.7); }
      for (const x of [60, 180, 330, 450]) { ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x - 3, 440, 6, 50); ctx.fillStyle = '#7a2f2a'; ctx.beginPath(); ctx.ellipse(x, 438, 24, 8, 0, 0, 7); ctx.fill(); } },                                                                          // 4 izakaya
    () => { back('#f3e9d2', '#b9a98c'); for (const x of [128, 384]) pendant(x, 50, '#d1432f'); const toys = ['#d1432f', '#3d7fd9', '#e2b93b', '#4fa35a', '#e98ab0', '#f1f1ec', '#8a5fd0'];
      shelves(14, 80, 484, 260, 4, toys, { round: 0.35, board: '#e9e2d0' }); for (let k = 0; k < 4; k++) { const x = 70 + k * 124; ctx.fillStyle = '#f4f4f1'; ctx.fillRect(x - 34, 352, 68, 88); ctx.fillStyle = 'rgba(180,215,235,0.8)'; ctx.fillRect(x - 28, 358, 56, 44); for (let j = 0; j < 10; j++) { ctx.fillStyle = pick(toys); ctx.beginPath(); ctx.arc(x - 20 + random() * 40, 372 + random() * 24, 7, 0, 7); ctx.fill(); } ctx.fillStyle = toys[k]; ctx.fillRect(x - 34, 404, 68, 8); ctx.fillStyle = '#9a9ea0'; ctx.beginPath(); ctx.arc(x, 424, 8, 0, 7); ctx.fill(); }
      for (const [x, col] of [[36, '#d1432f'], [476, '#3d7fd9'], [452, '#e2b93b']]) { ctx.strokeStyle = '#8d9294'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, 70); ctx.lineTo(x, 150); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, 48, 20, 25, 0, 0, 7); ctx.fill(); } },                  // 5 toy shop
    () => { back('#f0e3c8', '#a89678'); for (const x of [110, 256, 402]) pendant(x, 60, '#b8863a'); shelves(20, 100, 472, 140, 2, ['#c98a4b', '#a8682f', '#e3b877', '#8a5a2f', '#d9a25a'], { round: 0.9, board: '#c9a26b' });
      ctx.fillStyle = '#e9f0f2'; ctx.fillRect(20, 280, 472, 110); ctx.fillStyle = '#c9a26b'; ctx.fillRect(14, 272, 484, 10); ctx.fillRect(14, 388, 484, 52); ctx.fillStyle = '#9a9ea0'; ctx.fillRect(20, 332, 472, 4);
      for (let r = 0; r < 2; r++) for (let x = 40; x < 470; x += 44) { ctx.fillStyle = pick(['#c98a4b', '#a8682f', '#e3b877', '#8a5a2f']); ctx.beginPath(); ctx.ellipse(x + random() * 6, 318 + r * 52, 17, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(x - 3, 314 + r * 52, 8, 3, 0, 0, 7); ctx.fill(); if (r === 0) card(x - 12, 336, 24, 14); }
      card(190, 24, 130, 40, '#7a4a2f', '#f6e9c9'); },                                                                                                                                                                                                                         // 6 bakery
    () => { back('#d6dadb', '#8f989c'); for (let k = 0; k < 4; k++) { ctx.fillStyle = '#f4f7f2'; ctx.fillRect(60 + k * 112, 24, 70, 8); lamp(95 + k * 112, 30, 80, 0.6); } ctx.fillStyle = '#b9c0c3'; for (const x of [340, 420]) { ctx.fillRect(x, 150, 70, 290); ctx.fillStyle = '#8f989c'; ctx.fillRect(x + 34, 150, 2, 290); ctx.fillStyle = '#b9c0c3'; } ctx.fillStyle = '#2f3a40'; ctx.fillRect(374, 126, 76, 14); ctx.fillStyle = '#7fd08a'; ctx.fillRect(404, 130, 16, 6);
      counter(40, 330, 230, 110, '#f1f1ec'); ctx.fillStyle = '#2f66b0'; ctx.fillRect(110, 170, 90, 60); ctx.fillStyle = '#f4f7f2'; ctx.fillRect(126, 192, 58, 6); ctx.fillRect(126, 204, 38, 6); pot(300, 440, 1.5, '#3d6b4f'); pot(26, 440, 1.1, '#4f8a4a'); },                           // 7 office lobby
    // Each trade in TRADES (trades.js) has its own room: what stands behind the glass is what the sign outside says.
    () => { back('#f4f6f4', '#c9d0cc'); for (let k = 0; k < 4; k++) { ctx.fillStyle = '#ffffff'; ctx.fillRect(50 + k * 116, 20, 80, 8); lamp(90 + k * 116, 26, 90, 0.5); } const packs = ['#f4f4f1', '#e86a6a', '#6aa8e8', '#7fc98a', '#f2d24a', '#f4a15a', '#c9a0e0', '#ffffff'];
      shelves(12, 70, 488, 200, 4, packs, { board: '#e9ecea' }); counter(120, 330, 380, 110, '#f6f8f6'); ctx.fillStyle = '#1f8a4c'; ctx.fillRect(300, 290, 14, 40); ctx.fillRect(287, 303, 40, 14); card(150, 286, 90, 40, '#ffffff', '#1f8a4c'); card(360, 290, 110, 36, '#fff3c9', '#d1332b');
      shelves(10, 300, 100, 140, 2, packs, { board: '#e9ecea' }); for (let k = 0; k < 5; k++) { ctx.fillStyle = packs[(k * 3 + 1) % 8]; ctx.fillRect(140 + k * 70, 352, 52, 30); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(146 + k * 70, 358, 40, 6); } },                                   // 8 chemist
    () => { back('#e6d9bd', '#7d6a52'); ctx.fillStyle = '#c9a877'; ctx.fillRect(0, 0, N, 26); for (let k = 0; k < 8; k++) { ctx.fillStyle = '#f6efdc'; ctx.fillRect(40 + k * 56, 44, 34, 110); ctx.fillStyle = '#1f1c19'; for (let j = 0; j < 6; j++) ctx.fillRect(50 + k * 56, 54 + j * 16, 14, 9); ctx.fillStyle = '#b23a32'; ctx.fillRect(40 + k * 56, 140, 34, 14); }
      for (const x of [128, 256, 384]) pendant(x, 190, '#3a2f25'); ctx.fillStyle = 'rgba(210,235,240,0.75)'; ctx.fillRect(30, 262, 452, 56); ctx.fillStyle = '#e9f2f2'; ctx.fillRect(30, 296, 452, 22);
      for (let x = 46; x < 470; x += 30) { ctx.fillStyle = pick(['#d9534f', '#f08a6a', '#f6efe6', '#f2b84a', '#e86a5a', '#f4f4f1', '#c93a30']); ctx.beginPath(); ctx.ellipse(x + random() * 4, 300, 12, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f8f6ee'; ctx.fillRect(x - 10, 304, 22, 6); }
      counter(0, 318, N, 122, '#c9a26b'); ctx.fillStyle = '#d9b98a'; ctx.fillRect(0, 312, N, 12); for (const x of [70, 190, 322, 442]) { ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x - 3, 452, 6, 50); ctx.fillStyle = '#8a5f3a'; ctx.beginPath(); ctx.ellipse(x, 450, 26, 8, 0, 0, 7); ctx.fill(); } },                  // 9 sushi
    () => { back('#d9c9a4', '#5a4a3a'); for (let k = 0; k < 7; k++) { ctx.fillStyle = '#f3ecd9'; ctx.fillRect(30 + k * 66, 30, 40, 120); ctx.fillStyle = '#2b2622'; for (let j = 0; j < 6; j++) ctx.fillRect(42 + k * 66, 42 + j * 17, 16, 10); }
      for (const x of [110, 256, 402]) { pendant(x, 200, '#e9dcc0'); lamp(x, 204, 80, 0.5); } counter(260, 300, 252, 140, '#7a5236'); ctx.fillStyle = '#b9bdbf'; ctx.fillRect(300, 232, 70, 68); ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(335 + (random() - 0.5) * 40, 214 - k * 12, 18 + k * 3, 8, 0, 0, 7); ctx.fill(); }
      for (const x of [70, 190]) { ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 54, 372, 108, 10); ctx.fillRect(x - 46, 382, 8, 70); ctx.fillRect(x + 38, 382, 8, 70); for (const o of [-30, 30]) { ctx.fillStyle = '#2b2622'; ctx.beginPath(); ctx.ellipse(x + o, 364, 16, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b23a32'; ctx.beginPath(); ctx.ellipse(x + o, 362, 12, 4, 0, 0, 7); ctx.fill(); } } },   // 10 soba
    () => { back('#e4dcc2', '#8a7f66'); for (const x of [128, 384]) pendant(x, 60, '#2f5a44'); const tins = ['#2f5a44', '#1f3a2c', '#c9b37a', '#7a2a22', '#3a332c', '#d9c98a'];
      shelves(14, 96, 484, 180, 3, tins, { board: '#6b4a2f' }); for (let k = 0; k < 4; k++) { const x = 30 + k * 118; ctx.fillStyle = '#b08a5a'; ctx.fillRect(x, 318, 100, 122); ctx.fillStyle = '#8a6a44'; ctx.fillRect(x, 318, 100, 10); ctx.fillRect(x, 430, 100, 10); ctx.fillStyle = '#f3ecd9'; ctx.fillRect(x + 24, 350, 52, 58); ctx.fillStyle = '#2f5a44'; ctx.fillRect(x + 38, 360, 24, 38); }
      card(190, 30, 130, 44, '#2f5a44', '#f3efe2'); },                                                                                                                                                                                                                         // 11 tea
    () => { back('#e9dfc8', '#8f8370'); for (const x of [128, 384]) pendant(x, 54, '#3a2f25'); const glass = ['#3d6b4f', '#5a3a22', '#2f4a3d', '#c9b37a', '#e9f0e6', '#7a4a2f', '#1f3a5a', '#8a2f2a'];
      for (const [x, w] of [[12, 240], [262, 238]]) { ctx.fillStyle = '#4a3222'; ctx.fillRect(x, 80, w, 220); for (let r = 0; r < 3; r++) { for (let px = x + 8; px < x + w - 14; px += 15) { const col = pick(glass), hh = 44 + random() * 12; ctx.fillStyle = col; ctx.fillRect(px, 150 + r * 73 - hh, 11, hh); ctx.fillRect(px + 3, 150 + r * 73 - hh - 12, 5, 12); ctx.fillStyle = '#f3ecd9'; ctx.fillRect(px + 1, 150 + r * 73 - hh * 0.6, 9, 14); } ctx.fillStyle = '#7a5a3c'; ctx.fillRect(x, 150 + r * 73, w, 6); } }
      for (let k = 0; k < 6; k++) { const x = 20 + k * 80, col = ['#e2b93b', '#c0392b', '#e2b93b', '#2f6fb0', '#c0392b', '#e2b93b'][k]; for (let r = 0; r < 2 - (k % 3 === 2 ? 1 : 0); r++) { ctx.fillStyle = col; ctx.fillRect(x, 392 - r * 52, 72, 48); ctx.fillStyle = shade(col, -0.3); ctx.fillRect(x + 6, 400 - r * 52, 60, 10); ctx.fillRect(x + 6, 420 - r * 52, 60, 4); } } card(200, 26, 110, 40, '#f1ead8', '#2b2622'); },   // 12 liquor
    () => { back('#efe9df', '#b3a48c'); for (const x of [128, 384]) pendant(x, 50, '#d9d2c2'); ctx.fillStyle = '#8d9294'; ctx.fillRect(20, 108, 300, 5); const cloth = ['#27406b', '#7a2a22', '#e9e2cf', '#3d6b4f', '#b98ab0', '#2b2b2b', '#c9a26b', '#5a3a5a', '#d98f8f'];
      for (let x = 32; x < 310; x += 30) { const col = pick(cloth), l = 150 + random() * 60; ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x + 11, 100, 2, 12); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, 122); ctx.lineTo(x + 12, 112); ctx.lineTo(x + 24, 122); ctx.lineTo(x + 26, 112 + l); ctx.lineTo(x - 2, 112 + l); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x + 20, 122, 5, l - 10); }
      shelves(340, 90, 160, 220, 4, cloth, { board: '#c9b89a' }); for (const x of [390, 450]) { ctx.fillStyle = '#d9cdb8'; ctx.beginPath(); ctx.ellipse(x, 336, 11, 14, 0, 0, 7); ctx.fill(); ctx.fillStyle = pick(cloth); ctx.beginPath(); ctx.moveTo(x - 24, 352); ctx.lineTo(x + 24, 352); ctx.lineTo(x + 20, 440); ctx.lineTo(x - 20, 440); ctx.fill(); } counter(40, 372, 240, 68, '#b08a5a'); },   // 13 clothes
    () => { back('#eef3f6', '#aab6bd'); for (let k = 0; k < 3; k++) { ctx.fillStyle = '#ffffff'; ctx.fillRect(70 + k * 150, 20, 90, 8); lamp(115 + k * 150, 26, 90, 0.5); } ctx.fillStyle = '#8d9294'; ctx.fillRect(10, 96, 492, 5);
      for (let x = 20; x < 490; x += 22) { const col = pick(['#f4f4f1', '#27406b', '#2b2b2b', '#c9d3d9', '#e6d2cf', '#7fa3c7', '#f1f0ec']), l = 130 + random() * 50; ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x + 8, 88, 2, 12); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, 110); ctx.lineTo(x + 9, 102); ctx.lineTo(x + 18, 110); ctx.lineTo(x + 19, 102 + l); ctx.lineTo(x - 1, 102 + l); ctx.fill(); ctx.fillStyle = 'rgba(220,240,250,0.45)'; ctx.fillRect(x - 2, 104, 22, l + 8); }
      counter(30, 320, 330, 120, '#ffffff'); ctx.fillStyle = '#2f6fb0'; ctx.fillRect(30, 320, 330, 16); card(80, 350, 80, 50, '#eaf4fb', '#2f6fb0'); card(200, 350, 110, 50, '#fff3c9', '#d1432f'); ctx.fillStyle = '#d5dadd'; ctx.fillRect(390, 300, 100, 140); ctx.fillStyle = '#2f3a40'; ctx.beginPath(); ctx.arc(440, 372, 32, 0, 7); ctx.fill(); ctx.fillStyle = '#9fc4d8'; ctx.beginPath(); ctx.arc(440, 372, 24, 0, 7); ctx.fill(); },   // 14 cleaner
    () => { back('#f1efe8', '#b9b3a4'); for (let k = 0; k < 3; k++) { const x = 40 + k * 160; ctx.fillStyle = '#8d9294'; ctx.fillRect(x - 4, 76, 128, 168); ctx.fillStyle = '#cfe3ea'; ctx.fillRect(x, 80, 120, 160); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(x + 14, 232); ctx.lineTo(x + 58, 88); ctx.lineTo(x + 80, 88); ctx.lineTo(x + 36, 232); ctx.fill(); lamp(x + 60, 70, 70, 0.5);
        ctx.fillStyle = '#e9e6de'; ctx.fillRect(x - 6, 250, 132, 12); ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x + 54, 392, 12, 40); ctx.fillRect(x + 30, 430, 60, 8); ctx.fillStyle = '#7a2a22'; ctx.fillRect(x + 22, 300, 76, 70); ctx.fillRect(x + 16, 362, 88, 30); ctx.fillStyle = '#5a1f1a'; ctx.fillRect(x + 10, 340, 12, 40); ctx.fillRect(x + 98, 340, 12, 40); ctx.fillStyle = '#8f2f27'; ctx.fillRect(x + 36, 280, 48, 24); }
      for (let k = 0; k < 8; k++) { ctx.fillStyle = ['#d1332b', '#f4f4f1', '#27406b'][k % 3]; ctx.fillRect(486, 120 + k * 20, 16, 20); } },                                                                                                                                         // 15 barber
    () => { back('#f2f5f4', '#9fb0b4'); ctx.strokeStyle = 'rgba(160,180,186,0.6)'; ctx.lineWidth = 1; for (let x = 0; x < N; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 250); ctx.stroke(); } for (let y2 = 0; y2 < 250; y2 += 32) { ctx.beginPath(); ctx.moveTo(0, y2); ctx.lineTo(N, y2); ctx.stroke(); } for (const x of [128, 384]) { pendant(x, 70, '#f4f4f1'); lamp(x, 76, 100, 0.5); }
      for (let k = 0; k < 6; k++) card(24 + k * 82, 110, 60, 34, '#fffbe6', k % 2 ? '#1f5fa8' : '#c0392b'); ctx.fillStyle = '#dff0f6'; ctx.beginPath(); ctx.moveTo(10, 300); ctx.lineTo(502, 300); ctx.lineTo(512, 390); ctx.lineTo(0, 390); ctx.fill(); ctx.fillStyle = '#ffffff'; for (let k = 0; k < 90; k++) ctx.fillRect(random() * N, 300 + random() * 88, 5, 3);
      for (let r = 0; r < 3; r++) for (let x = 30 + r * 12; x < 480; x += 62) { const col = pick(['#b9c3c9', '#8fa3b0', '#d9534f', '#e98a6a', '#c9d3d9', '#5f7f9a']); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, 316 + r * 26, 24, 7, -0.1, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 20, 316 + r * 26); ctx.lineTo(x + 34, 308 + r * 26); ctx.lineTo(x + 34, 324 + r * 26); ctx.fill(); ctx.fillStyle = '#1f1f1f'; ctx.fillRect(x - 18, 313 + r * 26, 3, 3); }
      ctx.fillStyle = '#c9d0d2'; ctx.fillRect(0, 390, N, 50); for (const x of [60, 440]) { ctx.fillStyle = '#2f6fb0'; ctx.fillRect(x - 26, 400, 52, 44); ctx.fillStyle = '#1f4f88'; ctx.fillRect(x - 28, 398, 56, 6); } },                                                             // 16 fishmonger
    () => { back('#f6f1ea', '#b0a493'); for (const x of [110, 256, 402]) { pendant(x, 60, '#c0392b'); lamp(x, 66, 90, 0.45); } for (let k = 0; k < 5; k++) card(30 + k * 96, 120, 72, 40, '#fffbe6', '#c0392b'); shelves(20, 180, 472, 70, 1, ['#c9b37a', '#f4f4f1', '#7a2a22', '#e2b93b'], { board: '#d9d2c2' });
      ctx.fillStyle = 'rgba(225,240,244,0.85)'; ctx.fillRect(16, 282, 480, 110); ctx.fillStyle = '#f4f4f1'; ctx.fillRect(10, 274, 492, 10); ctx.fillRect(10, 390, 492, 50); ctx.fillStyle = '#9a9ea0'; ctx.fillRect(16, 336, 480, 4);
      for (let r = 0; r < 2; r++) for (let x = 30; x < 480; x += 50) { const col = pick(['#c0392b', '#d9534f', '#e98a8a', '#a82f2a', '#e6a0a0', '#b8433a']); ctx.fillStyle = '#f8f8f4'; ctx.fillRect(x - 4, 296 + r * 54, 44, 30); ctx.fillStyle = col; ctx.fillRect(x, 300 + r * 54, 36, 22); ctx.fillStyle = 'rgba(255,255,255,0.4)'; for (let j = 0; j < 3; j++) ctx.fillRect(x + 4 + j * 11, 302 + r * 54, 3, 18); if (r === 0) card(x + 4, 326, 26, 10, '#fffbe6', '#2b2b2b'); }
      ctx.fillStyle = '#c0392b'; ctx.fillRect(10, 400, 492, 8); },                                                                                                                                                                                                             // 17 butcher
    () => { back('#f0e9d6', '#a39679'); for (const x of [128, 384]) pendant(x, 50, '#e8b53a'); const goods = ['#d1432f', '#3d7fd9', '#e2b93b', '#4fa35a', '#f1f1ec', '#2b2b2b', '#e98ab0', '#f4a15a', '#27406b'];
      shelves(12, 84, 300, 250, 5, goods, { board: '#d9cdb0' }); shelves(330, 84, 170, 150, 3, ['#f4f1e6', '#e9e2cf', '#c9d3d9', '#f6efd0'], { board: '#d9cdb0' });
      for (let k = 0; k < 5; k++) { const x = 340 + k * 32; ctx.fillStyle = '#6f7a80'; ctx.fillRect(x, 286, 24, 44); for (let j = 0; j < 6; j++) { ctx.strokeStyle = pick(goods); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 3 + j * 3.6, 290); ctx.lineTo(x + 1 + j * 4.2, 254 - random() * 14); ctx.stroke(); } } counter(20, 356, 472, 84, '#c9a26b'); card(60, 370, 70, 44, '#ffffff', '#27406b'); card(160, 370, 70, 44, '#fff3c9', '#d1432f'); card(300, 372, 120, 40, '#f4f1e6', '#2b2b2b'); },   // 18 stationer
    () => { back('#ded0b2', '#6b5843'); ctx.fillStyle = '#7a2a22'; ctx.fillRect(0, 0, N, 60); for (let k = 1; k < 5; k++) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(k * N / 5 - 1, 20, 2, 40); } for (const x of [128, 384]) { pendant(x, 130, '#e9dcc0'); lamp(x, 136, 90, 0.5); } shelves(30, 150, 452, 90, 1, ['#7a2a22', '#2f5a44', '#c9b37a', '#f3ecd9', '#3a2f25'], { board: '#6b4a2f' });
      ctx.fillStyle = 'rgba(225,240,240,0.8)'; ctx.fillRect(16, 276, 480, 104); ctx.fillStyle = '#8a5f3a'; ctx.fillRect(10, 268, 492, 10); ctx.fillRect(10, 378, 492, 62); ctx.fillStyle = '#b9a98c'; ctx.fillRect(16, 328, 480, 4);
      for (let r = 0; r < 2; r++) for (let x = 40; x < 480; x += 40) { const col = pick(['#f2b8c6', '#b9d98a', '#f6f1e6', '#e9c46a', '#8a5a3c', '#f4a0a0', '#a8c66a']); ctx.fillStyle = '#2b2622'; ctx.fillRect(x - 15, 316 + r * 50, 30, 5); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, 306 + r * 50, 11, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(x - 3, 302 + r * 50, 4, 0, 7); ctx.fill(); if (r === 0) card(x - 10, 332, 20, 9, '#fffbe6', '#2b2b2b'); }
      for (let k = 0; k < 3; k++) { const x = 120 + k * 136; ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 3, 110, 2, 0); } },                                                                                                                                                         // 19 sweets
  ];
  shops.forEach((draw, i) => { ctx.save(); ctx.translate((i % 4) * N, Math.floor(i / 4) * N); ctx.beginPath(); ctx.rect(0, 0, N, N); ctx.clip(); draw(); const g = ctx.createLinearGradient(0, 0, 0, 50); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, N, 50); ctx.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
}

// The paper of a great hanging lantern, drawn once round it: the bamboo ribs as fine rings, and the lettering written down the front (a
// quarter of the way round) and down the back (three quarters). The lettering is real text, given by the landmark: it is the lantern's own
// name, not a shop sign.
export function lanternTexture(front = '', back = '', base = '#c2311f') {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, shade(base, -0.16)); g.addColorStop(0.3, shade(base, 0.05)); g.addColorStop(0.7, base); g.addColorStop(1, shade(base, -0.24));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Paint the bold Edo-lettering-like silhouette first. Ribs, paper joins
  // and the wash of the ink run THROUGH the letters rather than behind them.
  paintLanternInscription(ctx,front,0.25,W,H); paintLanternInscription(ctx,back,0.75,W,H);
  const random=rng(front.length*271+back.length*97+base.charCodeAt(3));
  for(let i=0;i<4600;i++){
    const x=random()*W,y=random()*H;
    ctx.fillStyle=i%3===0?'rgba(246,222,183,0.09)':'rgba(23,10,8,0.07)';
    ctx.fillRect(x,y,.8+random()*2.2,.65+random()*.9);
  }
  for(let x=0;x<W;x+=W/24){ctx.fillStyle='rgba(33,10,6,0.13)';ctx.fillRect(x,0,1.4,H);ctx.fillStyle='rgba(230,174,138,0.055)';ctx.fillRect(x+1.4,0,1.6,H);}
  for(let y=6;y<H;y+=12){
    ctx.fillStyle='rgba(31,8,4,0.25)';ctx.fillRect(0,y,W,2);
    ctx.fillStyle='rgba(240,185,145,0.10)';ctx.fillRect(0,y+2,W,1.8);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Vermilion (or any) paint on timber or concrete: an even coat, a little uneven in tone, darker where the rain runs and dust gathers.
export function paintTexture(base = '#c23a22') {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const ctx = c.getContext('2d'), random = rng(base.charCodeAt(2) * 13 + base.charCodeAt(5) * 5 + 3);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1), pale = random() < 0.5; g.addColorStop(0, pale ? 'rgba(255,210,180,0.035)' : 'rgba(60,0,0,0.045)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(random() * S, random() * S); ctx.scale(18 + random() * 40, 30 + random() * 80); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore(); }
  for (let i = 0; i < 30; i++) { const x = random() * S, y = random() * S; ctx.strokeStyle = 'rgba(50,0,0,0.04)'; ctx.lineWidth = 0.8 + random(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (random() - 0.5) * 2, y + 20 + random() * 70); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// The carved board under a great lantern: a dragon coiled among clouds, cut in wood. A simplified figure (a scaled body wound in a spiral, a
// head with horns and whiskers at its outer end), not a copy of any real carving.
export function dragonTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const ctx = c.getContext('2d'), random = rng(77);
  ctx.fillStyle = '#6b4a2c'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { ctx.strokeStyle = random() < 0.5 ? 'rgba(30,15,5,0.18)' : 'rgba(230,190,140,0.10)'; ctx.lineWidth = 1 + random() * 2; const y = random() * S; ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(S * 0.3, y + (random() - 0.5) * 14, S * 0.7, y + (random() - 0.5) * 14, S, y + (random() - 0.5) * 8); ctx.stroke(); }
  for (let i = 0; i < 16; i++) { const a = random() * 6.283, d = S * (0.12 + random() * 0.33), x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, r = 10 + random() * 16;        // clouds
    for (const [k, col] of [[1, 'rgba(35,18,6,0.5)'], [0.72, 'rgba(160,115,70,0.9)']]) { ctx.strokeStyle = col; ctx.lineWidth = 4 * k; ctx.beginPath(); for (let t = 0; t < 9; t += 0.2) { const rr = r * (1 - t / 10); ctx.lineTo(x + Math.cos(t + a) * rr, y + Math.sin(t + a) * rr); } ctx.stroke(); } }
  const at = t => { const a = t * 2.4 * 6.283 + 0.6, d = S * (0.08 + 0.34 * t); return [S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, a]; };
  for (const [w, col] of [[40, '#2c170a'], [32, '#9c6f42'], [14, '#c59a66']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); for (let t = 0; t <= 1.001; t += 0.004) { const q = at(t); ctx.lineTo(q[0], q[1]); } ctx.stroke(); }
  for (let t = 0.01; t < 0.99; t += 0.006) { const q = at(t); ctx.strokeStyle = 'rgba(45,22,8,0.75)'; ctx.lineWidth = 2; for (const o of [-9, 0, 9]) { const x = q[0] + Math.cos(q[2]) * o, y = q[1] + Math.sin(q[2]) * o; ctx.beginPath(); ctx.arc(x, y, 5.5, q[2] + 1.2, q[2] + 3.6); ctx.stroke(); } }   // scales
  { const q = at(1), dir = q[2] + 1.75; ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(dir); ctx.fillStyle = '#2c170a'; ctx.beginPath(); ctx.ellipse(14, 0, 40, 27, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#a87a4a'; ctx.beginPath(); ctx.ellipse(14, 0, 34, 21, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#2c170a'; ctx.lineWidth = 5; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-8, sgn * 14); ctx.quadraticCurveTo(-40, sgn * 30, -58, sgn * 16); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(44, sgn * 8); ctx.bezierCurveTo(70, sgn * 26, 60, sgn * 50, 84, sgn * 54); ctx.stroke(); ctx.lineWidth = 5; }
    ctx.fillStyle = '#f1e2c2'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.arc(22, sgn * 10, 5, 0, 6.283); ctx.fill(); } ctx.fillStyle = '#140a04'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.arc(23, sgn * 10, 2.4, 0, 6.283); ctx.fill(); }
    ctx.strokeStyle = '#2c170a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(30, -12); ctx.lineTo(50, 0); ctx.lineTo(30, 12); ctx.stroke(); ctx.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// The tablet of a shrine gate: gilt characters written down a dark board inside a gilt frame. The text is the tablet's own, given by the landmark.
export function tabletTexture(text = '') {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
  ctx.fillStyle = '#b8892a'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#e0b84a'; ctx.fillRect(6, 6, W - 12, H - 12); ctx.fillStyle = '#8a6418'; ctx.fillRect(18, 18, W - 36, H - 36);
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#16263d'); g.addColorStop(1, '#0d1828'); ctx.fillStyle = g; ctx.fillRect(24, 24, W - 48, H - 48);
  const chars = [...text]; if (chars.length) { const cell = (H - 80) / chars.length, size = Math.min(cell * 0.96, 170); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${size}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP",serif`;
    chars.forEach((ch, i) => { ctx.fillStyle = '#6e4f12'; ctx.fillText(ch, W / 2 + 2, 40 + cell * (i + 0.5) + 3); ctx.fillStyle = '#ecc95a'; ctx.fillText(ch, W / 2, 40 + cell * (i + 0.5)); }); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// The wall of a ruin: render gone grey and streaked by rain, blackened in places, and fallen away in patches to show the brick behind.
export function ruinTexture(base = '#b9b0a2') {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const ctx = c.getContext('2d'), random = rng(base.charCodeAt(1) * 7 + base.charCodeAt(3) * 3 + 11);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1), k = random(); g.addColorStop(0, k < 0.55 ? 'rgba(40,34,28,0.16)' : k < 0.8 ? 'rgba(235,228,212,0.14)' : 'rgba(86,70,52,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(random() * S, random() * S); ctx.scale(20 + random() * 70, 20 + random() * 90); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore(); }
  for (let i = 0; i < 3; i++) { const x = random() * S, y = random() * S, w = 22 + random() * 50, h = 16 + random() * 44;                                   // where the render has fallen: brick
    ctx.save(); ctx.beginPath(); for (let a = 0; a < 6.3; a += 0.5) { const r = 0.7 + random() * 0.5; ctx.lineTo(x + Math.cos(a) * w * r / 2, y + Math.sin(a) * h * r / 2); } ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#7d4a3a'; ctx.fillRect(x - w, y - h, w * 2, h * 2); for (let yy = y - h; yy < y + h; yy += 7) { ctx.fillStyle = 'rgba(190,175,155,0.55)'; ctx.fillRect(x - w, yy, w * 2, 1.3); const off = (Math.round(yy / 7) % 2) * 8; for (let xx = x - w + off; xx < x + w; xx += 16) ctx.fillRect(xx, yy, 1.3, 7); }
    for (let k = 0; k < 14; k++) { ctx.fillStyle = `rgba(${random() < 0.5 ? '40,20,12' : '160,96,74'},0.22)`; ctx.fillRect(x - w + random() * w * 2, y - h + random() * h * 2, 14, 6); } ctx.restore();
    ctx.strokeStyle = 'rgba(30,24,18,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y + 1.5, w * 0.5, h * 0.5, 0, 0.2, 2.9); ctx.stroke(); }
  for (let i = 0; i < 46; i++) { const x = random() * S, y = random() * S * 0.7, len = 40 + random() * 200; const g = ctx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, 'rgba(30,26,22,0.20)'); g.addColorStop(1, 'rgba(30,26,22,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, 2 + random() * 7, len); }   // rain streaks
  for (let i = 0; i < 12; i++) { ctx.strokeStyle = 'rgba(25,20,16,0.35)'; ctx.lineWidth = 0.8; let x = random() * S, y = random() * S; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (random() - 0.5) * 26; y += 8 + random() * 22; ctx.lineTo(x, y); } ctx.stroke(); }   // cracks
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Mirror glass: nearly all of what one sees in it is the sky it reflects; the picture is only the fine lines of the joints, a bay by a storey.
export function mirrorGlassTexture(base = '#9fb4c2') {
  // One picture covers four bays by four storeys (repeat 0.25), so that no two neighbouring panes need be alike, and so that the lights that come
  // on after dark (a second picture, the same size) fall on some panes and not others.
  const S = 512, B = 128, c = document.createElement('canvas'); c.width = c.height = S; const ctx = c.getContext('2d'), random = rng(base.charCodeAt(1) * 11 + 5);
  const n = document.createElement('canvas'); n.width = n.height = S; const lit = n.getContext('2d'); lit.fillStyle = '#000'; lit.fillRect(0, 0, S, S);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let by = 0; by < 4; by++) { const floorLit = random(); for (let bx = 0; bx < 4; bx++) { const x = bx * B, y = by * B;
      { const g = ctx.createLinearGradient(0, y, 0, y + B); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,20,40,0.10)'); ctx.fillStyle = g; ctx.fillRect(x, y, B, B); }
      for (let i = 0; i < 3; i++) { ctx.fillStyle = random() < 0.5 ? `rgba(255,255,255,${0.02 + random() * 0.08})` : `rgba(0,24,48,${0.02 + random() * 0.09})`; ctx.fillRect(x + i * B / 3, y, B / 3, B * 0.78);
        if (random() < (floorLit < 0.25 ? 0.85 : floorLit < 0.6 ? 0.4 : 0.12)) { lit.fillStyle = ['#ffe6b8', '#fff3dc', '#e9f1ff', '#ffd9a0'][Math.floor(random() * 4)]; lit.globalAlpha = 0.55 + random() * 0.45; lit.fillRect(x + i * B / 3 + 3, y + 6, B / 3 - 5, B * 0.78 - 10); lit.globalAlpha = 1; } }
      ctx.fillStyle = 'rgba(18,32,44,0.30)'; ctx.fillRect(x, y + B * 0.78, B, B * 0.22);
      ctx.fillStyle = 'rgba(14,26,36,0.6)'; ctx.fillRect(x, y, B, 2); ctx.fillRect(x, y + B * 0.78, B, 1.5); for (const mx of [0, B / 3, 2 * B / 3]) ctx.fillRect(x + mx, y, 1.6, B);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 2, y + 2, B, 1); } }
  const make = cv => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); t.anisotropy = 8; return t; };
  const map = make(c); map.userData.lights = make(n); return map;
}

// Cast concrete: the joints of the formwork panels, the row of tie holes in each, streaks where the rain runs down, a darker foot.
export function castConcreteTexture(base = '#b9b5ab') {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const ctx = c.getContext('2d'), random = rng(base.charCodeAt(2) * 9 + 21);
  ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 50; i++) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, random() < 0.5 ? 'rgba(60,58,54,0.07)' : 'rgba(240,236,226,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.save(); ctx.translate(random() * S, random() * S); ctx.scale(20 + random() * 50, 20 + random() * 60); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = 'rgba(50,48,44,0.13)'; for (const y of [0, 128]) ctx.fillRect(0, y, S, 2); for (const x of [0, 128]) ctx.fillRect(x, 0, 2, S);
  ctx.fillStyle = 'rgba(40,38,34,0.16)'; for (const x of [32, 96, 160, 224]) for (const y of [40, 104, 168, 232]) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.283); ctx.fill(); }
  for (let i = 0; i < 26; i++) { const x = random() * S, len = 40 + random() * 180, g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, 'rgba(40,38,34,0.16)'); g.addColorStop(1, 'rgba(40,38,34,0)'); ctx.fillStyle = g; ctx.fillRect(x, 0, 2 + random() * 6, len); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Four branching sprays in a single atlas. Greyscale preserves seasonal tints.
export function sprigAtlas(){
  const c=canvas(1024), ctx=c.getContext('2d'), random=rng(6529);
  for(let variant=0;variant<16;variant++){
    ctx.save();
    ctx.translate((variant%4)*256+128,Math.floor(variant/4)*256+128);
    const maple=variant===4||variant===5,fan=variant===6||variant===7;
    const evergreen=variant>=8&&variant<12,willow=variant===12||variant===13,bloom=variant>=14;
    ctx.beginPath();ctx.rect(-125,-125,250,250);ctx.clip();
    function blade(x,y,angle,len){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      const tone=173+Math.floor(random()*82);
      const r=len*(evergreen?.065:willow?.091:maple?.37:fan?.42:.155+(variant%4)*.023);
      const grad=ctx.createLinearGradient(0,-r,0,r);
      for(const [d,v] of [[0,.89],[.48,1],[.54,.80],[1,.94]]){
        const k=Math.round(tone*v);
        grad.addColorStop(d,'rgb('+k+','+k+','+k+')');
      }
      ctx.fillStyle=grad;
      ctx.beginPath();ctx.moveTo(0,0);
      if(maple){
        for(let k=-3;k<=3;k++){
          const a=k*.52,d=len*(.89-.095*Math.abs(k));
          ctx.lineTo(len*.27+Math.cos(a)*d,Math.sin(a)*d);
          ctx.lineTo(len*.27+Math.cos(a+.26)*d*.38,Math.sin(a+.26)*d*.38);
        }
      } else if(fan){
        ctx.quadraticCurveTo(len*.5,-.1*r,len*.73,-r*1.3);
        ctx.bezierCurveTo(len,-r,len*1.1,-r*.6,len*.94,-r*.15);
        ctx.lineTo(len*.74,0);ctx.lineTo(len,.12*r);
        ctx.quadraticCurveTo(len,r,len*.76,r*1.3);
        ctx.quadraticCurveTo(len*.58,.2*r,0,0);
      } else if(bloom){
        for(let k=0;k<5;k++){
          ctx.save();ctx.translate(len*.5,0);ctx.rotate(k*Math.PI*.4);
          ctx.moveTo(0,0);ctx.ellipse(len*.19,0,len*.26,len*.184,0,0,Math.PI*2);ctx.restore();
        }
      } else {
        ctx.bezierCurveTo(len*.24,-r*1.36,len*.55,-r,len,-r*.26);
        ctx.quadraticCurveTo(len*.44,1.74*r,0,0);
      }
      ctx.closePath();ctx.fill();
      if(bloom){
        ctx.fillStyle='rgba(222,170,134,.88)';ctx.beginPath();ctx.arc(len*.5,0,len*.108,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
    const blades=evergreen?32:bloom?19:15;
    const stems=evergreen?15:bloom?14:11;
    for(let k=0;k<stems;k++){
      const offset=(k/(stems-1)-.5)*2;
      const a=offset*(willow?.53:evergreen?1.43:1.93)+(random()-.5)*.31;
      const x=(random()-.5)*30+(willow?offset*44:0),y=34+random()*28;
      const dx=Math.sin(a),dy=-Math.cos(a);
      const reach=(willow?134+random()*17:106+random()*28)*(1-(willow?.07:.31)*Math.abs(offset));
      ctx.strokeStyle='#8b8272';ctx.lineWidth=1.55;ctx.beginPath();
      ctx.moveTo(0,84);ctx.lineTo(x,y);ctx.lineTo(x+dx*reach,y+dy*reach);ctx.stroke();
      for(let j=0;j<blades;j++){
        const t=reach*(.105+.865*j/blades),side=j%2?1:-1;
        const len=evergreen?14+random()*16:willow?33+random()*24:bloom?14+random()*16:17+random()*17;
        blade(x+t*dx,y+t*dy,a-Math.PI/2+side*((willow?.16:.51)+random()*.65),len);
      }
      blade(x+dx*reach,y+dy*reach,a-Math.PI/2,24);
    }
    ctx.restore();
  }
  const tex=toTexture(c,{repeat:false});tex.anisotropy=4;return tex;
}
