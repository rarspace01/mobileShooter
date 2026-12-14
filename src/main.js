import * as THREE from 'three';
import './style.css';
import {
  makeSoldierGeometry, makeEnemyGeometry, makeBulletGeometry, RANKS, makeSpiderlingGeometry, makeGoldWeight, makeCockroachGeometry,
  kenteBand, drawSankofa, drawDwennimmen,
  makeLabel, roundRect, outlinedText, hazardStripes,
} from './models.js';
import { buildLevel, LANES, mulberry32, WEAPONS, THEMES } from './level.js';
import { createHazards } from './hazards.js';
import { createBoss } from './bosses.js';
import { createScenery, trotro, stall, goodsStack } from './ghana.js';
import { Sfx } from './audio.js';
import { createInput } from './input.js';

// ---------------- version ----------------
// Each build has its own version. When it changes, the stored level and skill rating are reset so
// everyone starts fresh on a new build (sound and graphics settings are kept).
const APP_VERSION = __APP_VERSION__;
if (localStorage.getItem('appVersion') !== APP_VERSION) {
  for (const k of ['level', 'skill']) localStorage.removeItem(k);
  localStorage.setItem('appVersion', APP_VERSION);
}
for (const el of document.querySelectorAll('.app-version')) el.textContent = 'v' + APP_VERSION;

// ---------------- constants ----------------
const ROAD_HALF = 6;
const SQUAD_SPEED = 5.5;
const DPS_PER_SOLDIER = 3;
const BULLET_SPEED = 42;
const BULLET_RANGE = 30;
const MAX_VISIBLE_SOLDIERS = 220;
const MAX_ENEMIES = 2500;
const MAX_BULLETS = 900;
const MAX_PARTICLES = 900;
const HP_PER_SOLDIER = 5; // walking into a barrier costs ceil(hp / this) troopers
const ENEMY_SPEED = 3;

// ---------------- graphics quality ----------------
// 'auto' starts on high and drops to low once if the frame rate stays poor (e.g. Raspberry Pi, old phones).
const QUALITY_MODES = ['auto', 'high', 'low'];
let qualityMode = QUALITY_MODES.includes(localStorage.getItem('quality')) ? localStorage.getItem('quality') : 'auto';
let lowQ = qualityMode === 'low';
const Q = {
  get visibleSoldiers() { return lowQ ? 80 : MAX_VISIBLE_SOLDIERS; },
  get enemyDrawDist() { return lowQ ? 75 : 130; },
  get shooterScale() { return lowQ ? 0.5 : 1; },
  get particleScale() { return lowQ ? 0.4 : 1; },
  get pixelRatio() { return lowQ ? Math.min(window.devicePixelRatio, 1) * 0.75 : Math.min(window.devicePixelRatio, 1.75); },
};

// ---------------- renderer / scene ----------------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const SKY = 0xe9dcc4;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 45, 120);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 220);
const CAM_DIR = new THREE.Vector3(0, 0.66, 0.75).normalize();
let camDist = 24;
let camLead = 9; // how far ahead of the squad the camera looks

scene.add(new THREE.HemisphereLight(0xffffff, 0xb59f7f, 1.6));
const sun = new THREE.DirectionalLight(0xfff2dd, 1.8);
sun.position.set(-6, 14, 8);
scene.add(sun);

const litMat = new THREE.MeshLambertMaterial({ vertexColors: true });

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // keep ~15 units of road width visible regardless of screen shape
  const hTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  // landscape (PC / TV): the width is no constraint, so pull back far enough that the squad stays on screen
  camDist = THREE.MathUtils.clamp(7.6 / hTan, camera.aspect > 1 ? 27 : 18, 40);
  camLead = camera.aspect > 1 ? 5 : 9;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------- static world (ground, road, ruins) ----------------
const world = new THREE.Group();
scene.add(world);
const worldRefs = {
  groundMat: new THREE.MeshLambertMaterial({ color: 0xd8c7a3 }),
  roadMat: new THREE.MeshLambertMaterial({ color: 0xc4c5ca }),
};
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 1400), worldRefs.groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.05, -600);
  world.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 1400), worldRefs.roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -600);
  world.add(road);
  for (const s of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 1400), new THREE.MeshLambertMaterial({ color: 0x6d7079 }));
    curb.position.set(s * (ROAD_HALF + 0.25), 0.3, -600);
    world.add(curb);
  }
}
const scenery = createScenery(scene);

function applyTheme(t, L) {
  scene.background.setHex(t.sky);
  scene.fog.color.setHex(t.sky);
  worldRefs.groundMat.color.setHex(t.ground);
  worldRefs.roadMat.color.setHex(t.road);
  scenery.build(t.name, 45, G.d.boss.z - 70, L * 131 + 7, lowQ ? 0.5 : 1);
  document.documentElement.style.background = '#' + t.sky.toString(16).padStart(6, '0');
}

// ---------------- instanced actors ----------------
function makeInstanced(geo, max, mat = litMat) {
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.Color(1, 1, 1);
  for (let i = 0; i < max; i++) mesh.setColorAt(i, col);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}
// one mesh per rank (blue / green / yellow / red), each with every weapon's geometry
const soldierGeos = WEAPONS.map((w) => RANKS.map((rk) => makeSoldierGeometry(w, rk)));
const soldierMeshes = RANKS.map((rk, r) => makeInstanced(soldierGeos[0][r], MAX_VISIBLE_SOLDIERS));
const rankIdx = [0, 0, 0, 0];
function drawSoldiers(bobFn) {
  rankIdx.fill(0);
  for (let i = 0; i < G.soldiers.length; i++) {
    const s = G.soldiers[i];
    const r = s.rank;
    setInst(soldierMeshes[r], rankIdx[r]++, s.x, bobFn ? bobFn(s) : 0, s.z, RANKS[r].scale);
  }
  soldierMeshes.forEach((m, r) => { m.count = rankIdx[r]; m.instanceMatrix.needsUpdate = true; });
}
const enemyMesh = makeInstanced(makeEnemyGeometry(), MAX_ENEMIES);
const spiderMesh = makeInstanced(makeSpiderlingGeometry(), 400);
const roachMesh = makeInstanced(makeCockroachGeometry(), 200);
const bulletGeos = WEAPONS.map((w) => makeBulletGeometry(w.shape));
const bulletMesh = makeInstanced(bulletGeos[0], MAX_BULLETS, new THREE.MeshBasicMaterial({ vertexColors: true }));
const KENTE_COLORS = [[1.0, 0.75, 0.05], [0.15, 0.6, 0.25], [0.85, 0.2, 0.15]];
const particleMesh = makeInstanced(new THREE.BoxGeometry(0.16, 0.16, 0.16), MAX_PARTICLES, new THREE.MeshBasicMaterial());

function setInst(mesh, i, x, y, z, s, rotY = 0, sy = s) {
  const a = mesh.instanceMatrix.array, o = i * 16;
  const c = Math.cos(rotY) * s, sn = Math.sin(rotY) * s;
  a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0;
  a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
  a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0;
  a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
}
// draws the horde (grunts) and Ananse's spiderlings; returns nothing, sets both meshes
function drawEnemies(sq, time, dt, animate) {
  let ei = 0, si = 0, ri = 0;
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (e.z < sq.z - Q.enemyDrawDist) continue;
    const bob = animate && e.active ? Math.abs(Math.sin(time * 10 + e.ph)) * 0.07 : 0;
    if (e.kind === 3) {
      if (si >= 400) continue;
      setInst(spiderMesh, si, e.x, bob * 0.5, e.z, 1.2, Math.sin(time * 8 + e.ph) * 0.3);
      if (e.flash > 0) { e.flash -= dt; setCol(spiderMesh, si, 3, 3, 3); } else setCol(spiderMesh, si, 1, 1, 1);
      si++;
      continue;
    }
    if (e.kind === 2) { // giant cockroach scuttling along the road
      if (ri >= 200) continue;
      setInst(roachMesh, ri, e.x, 0, e.z, e.s * 0.75, animate ? Math.sin(time * 14 + e.ph) * 0.08 : 0);
      if (animate && e.flash > 0) { e.flash -= dt; setCol(roachMesh, ri, 3, 3, 3); } else setCol(roachMesh, ri, 1, 1, 1);
      ri++;
      continue;
    }
    // mosquitoes hover and wobble; the swarm buzzes even before it moves
    const hover = Math.sin(time * 6 + e.ph * 3) * 0.12 + Math.sin(time * 37 + e.ph) * 0.03;
    setInst(enemyMesh, ei, e.x + Math.sin(time * 3 + e.ph) * 0.05, hover + bob, e.z, e.s * 1.25, Math.sin(time * 2 + e.ph) * 0.35);
    if (animate && e.flash > 0) { e.flash -= dt; setCol(enemyMesh, ei, 3, 3, 3); }
    else enemyTint(ei, e);
    ei++;
  }
  for (const [m, n] of [[enemyMesh, ei], [spiderMesh, si], [roachMesh, ri]]) {
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  }
}
function enemyTint(i, e) {
  if (e.kind === 1) setCol(enemyMesh, i, 1.9, 1.3, 0.75); // tsetse fly: bigger and brown
  else setCol(enemyMesh, i, 1, 1, 1);
}
function setCol(mesh, i, r, g, b) {
  const a = mesh.instanceColor.array, o = i * 3;
  a[o] = r; a[o + 1] = g; a[o + 2] = b;
}

// web stuck over the squad while slowed by Ananse
const squadWeb = new THREE.Mesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 3;
    for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(i * 0.785) * 64, 64 + Math.sin(i * 0.785) * 64); x.stroke(); }
    for (const r of [16, 32, 48, 62]) { x.beginPath(); for (let i = 0; i <= 8; i++) x.lineTo(64 + Math.cos(i * 0.785) * r, 64 + Math.sin(i * 0.785) * r); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })(),
}));
squadWeb.rotation.x = -Math.PI / 2;
squadWeb.visible = false;
scene.add(squadWeb);

// squad shadow blob
const squadShadow = new THREE.Mesh(
  new THREE.CircleGeometry(1, 24),
  new THREE.MeshBasicMaterial({ color: 0x1a2340, transparent: true, opacity: 0.12, depthWrite: false })
);
squadShadow.rotation.x = -Math.PI / 2;
squadShadow.position.y = 0.02;
scene.add(squadShadow);

// ---------------- HUD ----------------
const $ = (id) => document.getElementById(id);
const hud = {
  level: $('level'), progress: $('progress-fill'), count: $('count'), banner: $('banner'),
  bossBar: $('boss-bar'), bossFill: $('boss-fill'), bossHp: $('boss-hp'),
  start: $('screen-start'), win: $('screen-win'), lose: $('screen-lose'),
  floats: $('floats'), mute: $('mute'), winText: $('win-text'), loseText: $('lose-text'),
  startLevel: $('start-level'), weapon: $('weapon'), quality: $('quality'),
  pause: $('pause'), pauseScreen: $('screen-pause'), pauseText: $('pause-text'),
};
const sfx = new Sfx();
hud.mute.textContent = sfx.muted ? '🔇' : '🔊';

function banner(text) {
  hud.banner.textContent = text;
  hud.banner.classList.remove('show');
  void hud.banner.offsetWidth;
  hud.banner.classList.add('show');
}

const _v = new THREE.Vector3();
function toScreen(x, y, z) {
  _v.set(x, y, z).project(camera);
  return [(_v.x * 0.5 + 0.5) * window.innerWidth, (-_v.y * 0.5 + 0.5) * window.innerHeight, _v.z < 1];
}

const floats = [];
function floatText(text, x, y, z, cls) {
  const el = document.createElement('div');
  el.className = 'float ' + (cls || '');
  el.textContent = text;
  hud.floats.appendChild(el);
  floats.push({ el, x, y, z, t: 0 });
}
function updateFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.t += dt;
    const [sx, sy] = toScreen(f.x, f.y + f.t * 2, f.z);
    f.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(${1 + Math.min(f.t * 4, 0.3)})`;
    f.el.style.opacity = String(Math.max(0, 1 - f.t / 1.1));
    if (f.t > 1.1) { f.el.remove(); floats.splice(i, 1); }
  }
}

// ---------------- labels for gates / barriers / pickups ----------------
const disposables = [];
const levelGroup = new THREE.Group();
scene.add(levelGroup);

function gateLabel(g, panelW = 5.7, grow = false) {
  const label = makeLabel(Math.round((256 * panelW) / 5.7), 128, (ctx, w, h, g, grow) => {
    const positive = g.op === '+' || g.op === 'x';
    ctx.fillStyle = positive ? 'rgba(60,140,255,0.55)' : 'rgba(255,60,60,0.55)';
    roundRect(ctx, 4, 4, w - 8, h - 8, 18); ctx.fill();
    kenteBand(ctx, 10, 6, w - 20, 12); // woven Kente trim
    kenteBand(ctx, 10, h - 18, w - 20, 12);
    ctx.lineWidth = 6; ctx.strokeStyle = positive ? '#bfe0ff' : '#ffc4c4'; ctx.stroke();
    const txt = `${g.op}${g.v}`;
    outlinedText(ctx, txt, w / 2, h / 2 + (grow ? 12 : 4), Math.min(78, ((w - 30) / txt.length) * 1.7), '#fff', positive ? '#123a86' : '#7a1212');
    if (grow && (g.op === '+' || g.op === '-')) outlinedText(ctx, 'SHOOT ▲', w / 2, 24, 22, '#ffe27a', '#3a2000');
  });
  label.draw(g, grow);
  disposables.push(label.tex);
  return label;
}

const pickupColors = {
  blue: { bg: '#2f7bf0', edge: '#1a4fb0', stroke: '#0f2f73' },
  yellow: { bg: '#ffd21f', edge: '#d9a400', stroke: '#6b4a00' },
  green: { bg: '#36c45a', edge: '#1f8a3c', stroke: '#0e4a1e' },
};
function pickupLabel(p) {
  const pal = pickupColors[p.color];
  const label = makeLabel(256, 160, (ctx, w, h) => {
    ctx.fillStyle = pal.edge; roundRect(ctx, 6, 14, w - 12, h - 20, 16); ctx.fill();
    ctx.fillStyle = '#d4a63a'; roundRect(ctx, 6, 6, w - 12, h - 24, 16); ctx.fill(); // brass frame
    ctx.fillStyle = pal.bg; roundRect(ctx, 14, 14, w - 28, h - 40, 12); ctx.fill();
    const bonus = p.color !== 'blue';
    if (bonus) drawSankofa(ctx, 46, h / 2 - 8, 44, pal.stroke);
    outlinedText(ctx, `${p.op}${p.v}`, bonus ? w / 2 + 22 : w / 2, h / 2 - 6, bonus ? 74 : 84, '#fff', pal.stroke);
  });
  label.draw();
  disposables.push(label.tex);
  return label;
}

function barrierLabel() {
  const label = makeLabel(512, 200, (ctx, w, h, hp) => {
    ctx.fillStyle = '#6b4424'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { // planks
      ctx.fillStyle = i % 2 ? '#9a6a3a' : '#8a5c30'; ctx.fillRect(6, 6 + i * ((h - 12) / 4), w - 12, (h - 12) / 4 - 4);
    }
    hazardStripes(ctx, 0, 0, w, 22);
    hazardStripes(ctx, 0, h - 22, w, 22);
    for (const bx of [26, w - 26]) { ctx.fillStyle = '#3a2412'; ctx.beginPath(); ctx.arc(bx, h / 2, 8, 0, 7); ctx.fill(); }
    outlinedText(ctx, String(Math.max(0, Math.ceil(hp))), w / 2, h / 2 + 4, 96, '#fff', '#2a1400');
  });
  disposables.push(label.tex);
  return label;
}

function weaponLabel(widthUnits, heightUnits) {
  const H = 256, W = Math.round((H * widthUnits) / heightUnits);
  const label = makeLabel(W, H, (ctx, w, h, hp, name) => {
    ctx.fillStyle = '#4a2a12'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#9a6236' : '#a8703e'; ctx.fillRect(8, 8 + i * ((h - 16) / 5), w - 16, (h - 16) / 5 - 3); }
    ctx.fillStyle = 'rgba(40,20,0,.55)'; roundRect(ctx, 22, 22, w - 44, h - 44, 18); ctx.fill();
    ctx.globalAlpha = 0.9;
    outlinedText(ctx, 'COCOA · GHANA', w / 2, 44, 22, '#f2d9a0', '#3a2000');
    ctx.globalAlpha = 1;
    drawDwennimmen(ctx, 70, h * 0.62, 62, '#ffe27a');
    const fit = (txt, max) => Math.min(max, ((w - 150) / txt.length) * 1.55);
    outlinedText(ctx, name, w / 2 + 34, h * 0.45, fit(name, 70), '#ffe27a', '#3a2000');
    const hpTxt = String(Math.max(0, Math.ceil(hp)));
    outlinedText(ctx, hpTxt, w / 2 + 34, h * 0.76, fit(hpTxt, 84), '#fff', '#1a1a1a');
  });
  disposables.push(label.tex);
  return label;
}

// ---------------- game state ----------------
let G = null;
// what hazards.js / bosses.js may use
const api = {
  get G() { return G; },
  get state() { return state; },
  group: levelGroup,
  burst: (...a) => burst(...a),
  killSoldiers: (n, x, z) => killSoldiers(n, x, z),
  killInArea: (test, x, z, cap) => killInArea(test, x, z, cap),
  floatText: (...a) => floatText(...a),
  banner: (t) => banner(t),
  sfx,
  shake: (v) => { G.shake = Math.max(G.shake, v); },
  HP_PER_SOLDIER,
  spawnEnemy(x, z, kind = 0) {
    if (G.enemies.length >= MAX_ENEMIES) return;
    const tough = kind === 1; // kind 3: Ananse's spiderlings (weak but fast)
    G.enemies.push({
      x, z, hp: tough ? 4 : 1, kind, tough, s: tough ? 1.45 : 1, cost: tough ? 3 : 1,
      xmin: -ROAD_HALF + 0.3, xmax: ROAD_HALF - 0.3, zMax: Infinity, lane: false,
      ph: Math.random() * 6.28, speed: ENEMY_SPEED * (kind === 3 ? 1.5 : 1) * (0.9 + Math.random() * 0.2), active: true, flash: 0,
    });
  },
  web: (t) => { G.webT = Math.max(G.webT || 0, t); floatText('WEBBED!', G.squad.x, 2.6, G.squad.z - 1, 'bad'); },
  anim: (fn) => G.anims.push(fn),
  addZone: (z) => hazards.addZone(z),
};
const hazards = createHazards(api);
let state = 'menu'; // menu | play | won | lost
let level = parseInt(localStorage.getItem('level') || '1', 10) || 1;

function clearLevel() {
  for (const c of [...levelGroup.children]) {
    levelGroup.remove(c);
    c.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
  }
  disposables.forEach((t) => t.dispose());
  disposables.length = 0;
  floats.forEach((f) => f.el.remove());
  floats.length = 0;
}

const metalMat = new THREE.MeshLambertMaterial({ color: 0x5a5e66 });
const postMat = new THREE.MeshLambertMaterial({ color: 0x7a4a24 }); // carved wood
const goldMat = new THREE.MeshLambertMaterial({ color: 0xe0b030 });
const wallMat = new THREE.MeshLambertMaterial({ color: 0x9a9ca3 });
const crateMat = new THREE.MeshLambertMaterial({ color: 0x9a6236 });
const sceneryMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const barrierGeos = { bus: [trotro(0xf4f0e6, 0x2f6fe0), trotro(0xf2c418, 0x2f8a3a)], stall: [stall(0xd8312b, 0x2f6fe0)], goods: [goodsStack()] };
const goldWeightGeos = [makeGoldWeight(false), makeGoldWeight(true)];

// ---------------- adaptive difficulty ----------------
// Difficulty grows slowly with the level and is scaled by a hidden skill rating (0.5 - 1.8, starts at 1)
// that rises when the player wins with many troopers left and drops after a defeat.
let skill = Math.min(1.8, Math.max(0.5, parseFloat(localStorage.getItem('skill')) || 1));
function difficultyFor(L) { return Math.max(0.6, (1 + (L - 1) * 0.65) * skill); }
function adjustSkill(delta) {
  skill = Math.min(1.8, Math.max(0.5, skill + delta));
  localStorage.setItem('skill', skill.toFixed(3));
}

function newGame(L) {
  clearLevel();
  squadWeb.visible = false;
  const D = difficultyFor(L);
  const d = buildLevel(L, D);
  G = {
    L, D, d, peak: d.start,
    count: d.start,
    squad: { x: 0, z: 0, tx: 0, rx: 0.5, rz: 0.5, laneIdx: -1 },
    soldiers: [],
    enemies: [],
    bullets: [],
    particles: [],
    gates: [], barriers: [], pickups: [], lanes: d.lanes,
    boss: null,
    fireAcc: 0,
    shake: 0,
    endTimer: 0,
    bannerFlags: {},
    lengthZ: -d.boss.arenaStop,
    weapon: 0,
    viewBottomZ: 30,
    anims: [],
    webT: 0,
  };
  applyTheme(THEMES[d.theme], L);
  setWeapon(0, true);

  // gates
  for (const gd of d.gates) {
    const grp = new THREE.Group();
    grp.position.z = gd.z;
    const sides = [];
    const n = gd.options.length, cell = (ROAD_HALF * 2) / n;
    gd.options.forEach((g0, i) => {
      const g = { ...g0 };
      const pw = cell - 0.3;
      const label = gateLabel(g, pw, gd.grow);
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(pw, 2.6),
        new THREE.MeshBasicMaterial({ map: label.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
      );
      panel.position.set(-ROAD_HALF + (i + 0.5) * cell, 1.6, 0);
      grp.add(panel);
      sides.push({ g, panel, label, dmg: 0, dirty: false });
    });
    const posts = [];
    for (let i = 0; i <= n; i++) posts.push(Math.max(-5.95, Math.min(5.95, -ROAD_HALF + i * cell)));
    for (const px of posts) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3, 0.22), postMat);
      post.position.set(px, 1.5, 0);
      grp.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.34), goldMat);
      cap.position.set(px, 3.05, 0);
      grp.add(cap);
    }
    levelGroup.add(grp);
    G.gates.push({ z: gd.z, sides, grp, used: false, grow: !!gd.grow, cycle: !!gd.cycle, cycleT: 1.6, flip: 0 });
  }

  // hordes
  for (const h of d.hordes) {
    const rnd = mulberry32(Math.floor(-h.z * 13) + L);
    const add = (x, z, r, kind) => {
      if (G.enemies.length >= MAX_ENEMIES) return;
      const brute = kind === 2, tough = kind === 1;
      G.enemies.push({
        x, z,
        hp: brute ? Math.round(25 + D * 10) : tough ? 4 : 1,
        kind, tough: kind > 0,
        s: brute ? 2.3 : tough ? 1.45 : 1,
        cost: brute ? 8 : tough ? 3 : 1,
        xmin: h.lane ? h.x0 - 0.3 : -ROAD_HALF + 0.3, xmax: h.lane ? h.x1 + 0.3 : ROAD_HALF - 0.3,
        zMax: h.lane ? h.lane.zMax - r * 0.42 : Infinity,
        lane: !!h.lane,
        ph: rnd() * 6.28,
        speed: brute ? ENEMY_SPEED * 0.7 : ENEMY_SPEED * (0.9 + rnd() * 0.2),
        active: false,
        flash: 0,
      });
    };
    const kindOf = () => (rnd() < h.tough ? 1 : 0);
    if (h.shape === 'scatter') {
      const n = Math.round(h.rows * h.cols * 0.6);
      for (let i = 0; i < n; i++) {
        add(h.x0 + rnd() * (h.x1 - h.x0), h.z - rnd() * h.rows * h.spacing, 0, kindOf());
      }
    } else {
      for (let r = 0; r < h.rows; r++) {
        for (let c = 0; c < h.cols; c++) {
          const t = h.cols === 1 ? 0.5 : c / (h.cols - 1);
          if (h.shape === 'split' && t > 0.34 && t < 0.66) continue;
          if (h.shape === 'wedge' && Math.abs(t - 0.5) > (r + 1) / h.rows * 0.9) continue;
          add(
            h.x0 + (h.x1 - h.x0) * t + (rnd() - 0.5) * 0.25 + (r % 2 ? 0.15 : -0.15),
            h.z - r * h.spacing + (rnd() - 0.5) * 0.2,
            r, kindOf()
          );
        }
      }
    }
    for (let i = 0; i < (h.brutes || 0); i++) {
      const t = h.brutes === 1 ? 0.5 : i / (h.brutes - 1);
      add(h.x0 + 0.8 + (h.x1 - h.x0 - 1.6) * t, h.z + 2, 0, 2);
    }
  }

  // lane dividers
  for (const ln of d.lanes) {
    for (const x of [-2, 2]) {
      const len = ln.z0 - ln.z1;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, len), wallMat);
      wall.position.set(x, 0.55, (ln.z0 + ln.z1) / 2);
      levelGroup.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, len), metalMat);
      cap.position.set(x, 1.15, (ln.z0 + ln.z1) / 2);
      levelGroup.add(cap);
    }
  }

  // barriers
  for (const b of d.barriers) {
    const w = b.x1 - b.x0 - 0.2;
    const isWeapon = b.weapon !== undefined;
    const label = isWeapon ? weaponLabel(w, 2.2) : barrierLabel();
    const drawLabel = isWeapon ? (hp) => label.draw(hp, WEAPONS[b.weapon].name) : (hp) => label.draw(hp);
    drawLabel(b.hp);
    const side = isWeapon ? crateMat : postMat;
    const mats = [side, side, side, side, new THREE.MeshLambertMaterial({ map: label.tex }), side];
    const h = isWeapon ? 2.2 : 1.4;
    const mesh = new THREE.Group();
    const front = new THREE.Mesh(new THREE.BoxGeometry(w, h, isWeapon ? 1.2 : 0.3), mats);
    front.position.y = h / 2;
    mesh.add(front);
    if (isWeapon) { // cocoa sacks on top
      for (const sx of [-0.25, 0.2]) {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6).scale(1.2, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0xcbb98e }));
        sack.position.set(sx * w, h + 0.2, 0);
        mesh.add(sack);
      }
    } else { // a broken-down trotro or a market stall behind the sign
      const k = Math.abs(Math.round(b.z * 7 + b.x0 * 3)) % 3;
      const geo = k === 0 ? barrierGeos.bus[Math.abs(Math.round(b.z)) % 2] : k === 1 ? barrierGeos.stall[0] : barrierGeos.goods[0];
      const prop = new THREE.Mesh(geo, sceneryMat);
      if (k === 0) { prop.rotation.y = Math.PI / 2; prop.scale.set(1, 1, Math.min(1, (w + 0.2) / 4.4)); }
      else prop.scale.setScalar(Math.min(1.4, w / 2.3));
      prop.position.z = -1.4;
      prop.userData.shared = true;
      mesh.add(prop);
    }
    mesh.position.set((b.x0 + b.x1) / 2, 0, b.z);
    label.redraw = drawLabel;
    levelGroup.add(mesh);
    G.barriers.push({ ...b, maxHp: b.hp, mesh, label, dirty: false, alive: true, shakeT: 0 });
  }

  // pickups (sign boards)
  const labelCache = new Map();
  for (const p of d.pickups) {
    const key = p.color + p.op + p.v;
    if (!labelCache.has(key)) labelCache.set(key, pickupLabel(p));
    const label = labelCache.get(key);
    const big = p.color !== 'blue';
    const grp = new THREE.Group();
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(big ? 2.4 : 1.9, big ? 1.5 : 1.2),
      new THREE.MeshLambertMaterial({ map: label.tex, transparent: true, side: THREE.DoubleSide })
    );
    sign.position.y = big ? 1.25 : 1.0;
    sign.rotation.x = -0.25;
    grp.add(sign);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), postMat);
    post.position.y = 0.3;
    grp.add(post);
    const gw = new THREE.Mesh(goldWeightGeos[big ? 1 : 0], sceneryMat); // Akan gold weight / carved stool
    gw.position.set(0, big ? 2.05 : 1.65, -0.15);
    gw.scale.setScalar(big ? 1.1 : 1.3);
    gw.userData.shared = true;
    grp.add(gw);
    grp.position.set(p.x, 0, p.z);
    levelGroup.add(grp);
    G.pickups.push({ ...p, grp, taken: false, t: 0 });
  }

  // hazards + boss
  hazards.build(d);
  G.boss = createBoss(d.boss, api);

  hud.level.textContent = `LEVEL ${L}`;
  hud.bossBar.classList.add('hidden');
  rebuildFormation();
  for (const s of G.soldiers) { s.x = G.squad.x + s.ox; s.z = G.squad.z + s.oz; }
}

// ---------------- squad formation ----------------
function laneBounds() {
  const sq = G.squad;
  if (sq.laneIdx >= 0) return LANES[sq.laneIdx];
  return [-ROAD_HALF, ROAD_HALF];
}

// The squad always marches in a packed block that fits inside one lane, so its shape does not
// change when entering a lane section; a bigger squad grows deeper, not wider.
const FORMATION_SPACING = 0.34;
const FORMATION_MAX_COLS = Math.floor((LANES[0][1] - LANES[0][0] - 0.8) / FORMATION_SPACING) + 1; // 10 for 4-wide lanes

// When the squad is bigger than we can draw, stack troopers: 10 blue -> 1 green, 10 green -> 1 yellow,
// 10 yellow -> 1 red. Only as much as needed to fit, so small squads stay all blue.
function rankComposition(count, max) {
  const c = [count, 0, 0, 0];
  let excess = count - max;
  for (let r = 0; r < 3 && excess > 0; r++) {
    const m = Math.min(Math.floor(c[r] / 10), Math.ceil(excess / 9));
    c[r] -= m * 10; c[r + 1] += m; excess -= m * 9;
  }
  return c;
}

function rebuildFormation() {
  const comp = rankComposition(G.count, Q.visibleSoldiers);
  G.ranks = comp;
  const V = Math.min(comp[0] + comp[1] + comp[2] + comp[3], Q.visibleSoldiers);
  const sp = FORMATION_SPACING;
  const cols = Math.max(1, Math.min(FORMATION_MAX_COLS, Math.round(Math.sqrt(V) * 1.1)));
  const rows = Math.max(1, Math.ceil(V / cols));
  const rowSp = sp * 0.9;
  const list = G.soldiers;
  while (list.length < V) list.push({ x: G.squad.x, z: G.squad.z + 1, ox: 0, oz: 0, ph: Math.random() * 6.28 });
  list.length = V;
  // highest ranks march in front
  let r = 3, left = comp[3];
  for (let i = 0; i < V; i++) {
    while (left <= 0 && r > 0) { r--; left = comp[r]; }
    list[i].rank = r; left--;
  }
  for (let i = 0; i < V; i++) {
    const r = Math.floor(i / cols);
    const inRow = r === rows - 1 ? V - r * cols : cols; // last row may be partial: keep it centred
    const c = i % cols;
    const s = list[i];
    const jx = Math.sin(s.ph * 3.1) * 0.05, jz = Math.cos(s.ph * 2.3) * 0.05;
    s.ox = (c - (inRow - 1) / 2) * sp + (r % 2 ? sp * 0.25 : -sp * 0.25) * (inRow > 1 ? 1 : 0) + jx;
    s.oz = (r - (rows - 1) / 2) * rowSp + jz; // front row (r = 0) leads
  }
  G.squad.rx = ((Math.min(cols, V) - 1) / 2) * sp + sp * 0.25 + 0.25;
  G.squad.rz = ((rows - 1) / 2) * rowSp + 0.3;
}

function setCount(n, x, z) {
  const before = G.count;
  n = Math.max(0, Math.round(n));
  G.count = n;
  if (n !== before && x !== undefined) {
    const diff = n - before;
    floatText(diff > 0 ? `+${diff}` : `${diff}`, x, 2, z, diff > 0 ? 'good' : 'bad');
    diff > 0 ? sfx.gain() : sfx.loss();
  }
  rebuildFormation();
  if (n <= 0) lose();
}

function applyOp(op, v) {
  const c = G.count;
  switch (op) {
    case '+': return c + v;
    case '-': return c - v;
    case 'x': return c * v;
    case '÷': return Math.ceil(c / v);
  }
  return c;
}

function killSoldiers(n, x, z) {
  n = Math.min(n, G.count);
  for (let i = 0; i < Math.min(n, 12); i++) {
    const s = G.soldiers[G.soldiers.length - 1 - i] || G.squad;
    burst(s.x ?? x, 0.5, s.z ?? z, 4, 0.25, 0.45, 1.0);
  }
  G.count -= n;
  rebuildFormation();
  if (G.count <= 0) lose();
}

// kill the share of the squad standing where test(x, z) is true (troopers weighted by their rank)
function killInArea(test, x, z, cap = 0.3) {
  if (!G.count || state !== 'play') return 0;
  let inside = 0, total = 0;
  for (const s of G.soldiers) {
    const v = RANKS[s.rank].value;
    total += v;
    if (test(s.x, s.z)) inside += v;
  }
  if (!inside) return 0;
  // one hit never takes more than a share of the squad (30% for hazards, 50% for boss attacks),
  // so a big army is punished but not wiped out by a single mistake
  const n = Math.min(G.count, Math.ceil(G.count * cap) + 2, Math.max(1, Math.round((G.count * inside) / total)));
  floatText(`-${n}`, x, 2, z, 'bad');
  sfx.loss();
  killSoldiers(n, x, z);
  return n;
}

// ---------------- particles ----------------
function burst(x, y, z, n, r, g, b, speed = 4) {
  n = lowQ ? Math.ceil(n * Q.particleScale) : n;
  for (let i = 0; i < n; i++) {
    if (G.particles.length >= MAX_PARTICLES) G.particles.shift();
    G.particles.push({
      x, y, z,
      vx: (Math.random() - 0.5) * speed, vy: Math.random() * speed + 1.5, vz: (Math.random() - 0.5) * speed,
      life: 0.5 + Math.random() * 0.4, t: 0, r, g, b, s: 0.6 + Math.random() * 0.8,
    });
  }
}

// ---------------- input ----------------
let dragging = false, lastX = 0;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; sfx.unlock(); });
window.addEventListener('pointermove', (e) => {
  if (!dragging || !G) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  G.squad.tx += (dx / window.innerWidth) * ROAD_HALF * 2.6;
});
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointercancel', () => { dragging = false; });
const KEY_STEER_SPEED = 12; // road units per second at full stick / key held
const input = createInput({
  onConfirm: () => {
    sfx.unlock();
    if (state === 'paused') { // press the selected pause-menu button
      const sel = hud.pauseScreen.querySelector('.btn.sel') || $('btn-resume');
      sel.click();
      return;
    }
    // press the button of whichever screen is showing
    input_confirm();
  },
  onMute: () => toggleSound(),
  onPause: (fromStart, backOnly) => {
    if (state === 'play' && !backOnly) pauseGame();
    else if (state === 'paused') resumeGame();
    else if (fromStart) input_confirm(); // controller Start still presses PLAY / NEXT / RETRY
  },
  onNav: (dir) => {
    if (state !== 'paused') return;
    const btns = [...hud.pauseScreen.querySelectorAll('.btn')];
    let i = btns.indexOf(document.activeElement);
    i = i < 0 ? 0 : (i + dir + btns.length) % btns.length;
    btns[i].focus();
    btns.forEach((b, k) => b.classList.toggle('sel', k === i));
  },
});
function input_confirm() {
  for (const id of ['btn-play', 'btn-next', 'btn-retry']) {
    const btn = $(id);
    if (btn.offsetParent !== null) { btn.click(); return; }
  }
}

// ---------------- update ----------------
const grid = new Map();
function cellKey(z) { return Math.floor(z); }

function update(dt) {
  const sq = G.squad;
  const time = performance.now() / 1000;

  // --- squad movement ---
  const bossBlocked = sq.z <= G.d.boss.arenaStop;
  const speed = state === 'play' && !bossBlocked ? SQUAD_SPEED : 0;
  const prevZ = sq.z;
  sq.z -= speed * dt;
  if (sq.z < G.d.boss.arenaStop) sq.z = G.d.boss.arenaStop;

  // lane entry / exit
  for (const ln of G.lanes) {
    if (prevZ > ln.z0 && sq.z <= ln.z0) {
      sq.laneIdx = sq.x < -2 ? 0 : sq.x > 2 ? 2 : 1;
      rebuildFormation();
    }
    if (prevZ > ln.z1 && sq.z <= ln.z1) {
      sq.laneIdx = -1;
      rebuildFormation();
    }
  }
  const [la, lb] = laneBounds();
  sq.tx = THREE.MathUtils.clamp(sq.tx, la + sq.rx, lb - sq.rx);
  if (sq.rx * 2 > lb - la) sq.tx = (la + lb) / 2;
  if (G.webT > 0) G.webT -= dt; // stuck in Ananse's web: steering is sluggish for a moment
  sq.x += (sq.tx - sq.x) * Math.min(1, dt * (G.webT > 0 ? 2 : 12));
  squadWeb.visible = G.webT > 0;
  if (squadWeb.visible) { squadWeb.position.set(sq.x, 1.0, sq.z); squadWeb.scale.set(sq.rx + 0.4, sq.rz + 0.4, 1); squadWeb.material.opacity = Math.min(0.8, G.webT); }

  // banners
  const bf = G.bannerFlags;
  for (const ln of G.lanes) {
    const k = 'lane' + ln.z0;
    if (!bf[k] && sq.z - ln.z0 < 26) { bf[k] = 1; banner('CHOOSE YOUR LANE'); }
  }

  if (G.count > G.peak) G.peak = G.count;

  // --- soldiers ---
  const follow = Math.min(1, dt * 9);
  for (let i = 0; i < G.soldiers.length; i++) {
    const s = G.soldiers[i];
    s.x += (sq.x + s.ox - s.x) * follow;
    s.z += (sq.z + s.oz - s.z) * follow;
  }
  drawSoldiers(speed > 0 ? (s) => Math.abs(Math.sin(time * 12 + s.ph)) * 0.08 : null);
  squadShadow.position.set(sq.x, 0.02, sq.z);
  squadShadow.scale.set(sq.rx + 0.3, sq.rz + 0.3, 1);

  // --- gates ---
  for (const g of G.gates) {
    if (g.used) continue; // stays in the world and scrolls off screen naturally
    for (const sd of g.sides) if (sd.dirty) { sd.dirty = false; sd.label.draw(sd.g, g.grow); }
    if (g.cycle && sq.z - g.z < 60) {
      // the options rotate between the panels: flip, swap, flip back
      g.cycleT -= dt;
      if (g.cycleT <= 0 && g.flip === 0) g.flip = 0.001;
      if (g.flip > 0) {
        const before = g.flip;
        g.flip += dt / 0.3;
        if (before < 0.5 && g.flip >= 0.5) {
          const opts = g.sides.map((sd) => sd.g);
          opts.unshift(opts.pop());
          g.sides.forEach((sd, i) => { sd.g = opts[i]; sd.label.draw(sd.g, false); });
        }
        if (g.flip >= 1) { g.flip = 0; g.cycleT = 1.6; }
        for (const sd of g.sides) sd.panel.scale.x = Math.max(0.02, Math.abs(Math.cos(Math.min(1, g.flip) * Math.PI)));
      }
    }
    if (sq.z - sq.rz * 0.3 <= g.z) {
      g.used = true;
      const n = g.sides.length;
      const idx = THREE.MathUtils.clamp(Math.floor(((sq.x + ROAD_HALF) / (ROAD_HALF * 2)) * n), 0, n - 1);
      const side = g.sides[idx];
      setCount(applyOp(side.g.op, side.g.v), sq.x, sq.z - 1);
      side.panel.material.opacity = 0.2;
      for (const sd of g.sides) sd.panel.scale.x = 1;
    }
  }

  // --- pickups ---
  for (const p of G.pickups) {
    if (p.missed) continue; // passed by: keep it in the world until it scrolls off screen
    if (p.taken) {
      p.t += dt;
      p.grp.position.y = p.t * 6;
      p.grp.scale.setScalar(Math.max(0.01, 1 - p.t * 2.5));
      if (p.t > 0.4) p.grp.visible = false;
      continue;
    }
    if (sq.z - sq.rz * 0.5 <= p.z && Math.abs(sq.x - p.x) < 2.2) {
      p.taken = true;
      setCount(applyOp(p.op, p.v), p.x, p.z);
    } else if (sq.z < p.z - 3) {
      p.missed = true;
    }
  }

  // --- barriers (contact) ---
  for (const b of G.barriers) {
    if (!b.alive) continue;
    if (sq.z - sq.rz * 0.5 <= b.z + 0.3 && prevZ - sq.rz * 0.5 > b.z + 0.3 && sq.x > b.x0 && sq.x < b.x1) {
      if (b.optional) { // weapon crate on the open road: not broken in time = upgrade missed
        b.alive = false; b.mesh.visible = false;
        burst((b.x0 + b.x1) / 2, 0.8, b.z, 10, 0.8, 0.5, 0.2, 5);
        floatText('MISSED', sq.x, 2, sq.z - 1, 'bad');
        continue;
      }
      const cost = Math.ceil(b.hp / HP_PER_SOLDIER);
      breakBarrier(b);
      floatText(`-${Math.min(cost, G.count)}`, sq.x, 2, sq.z - 1, 'bad');
      sfx.loss();
      killSoldiers(cost, sq.x, sq.z);
    }
  }

  // --- enemies ---
  grid.clear();
  const bossNear = G.boss && !G.boss.dead;
  let liveNear = 0;
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    const dz = sq.z - e.z;
    if (!e.active && dz < 32) {
      e.active = true;
      if (!e.lane && !bf['horde' + Math.round(e.z / 50)]) { bf['horde' + Math.round(e.z / 50)] = 1; banner('SWAT THE SWARM!'); }
    }
    if (e.active) {
      liveNear++;
      e.z = Math.min(e.z + e.speed * dt, e.zMax);
      if (Math.abs(dz) < 16) {
        const dir = Math.sign(sq.x - e.x);
        e.x += dir * Math.min(Math.abs(sq.x - e.x), 1.4 * dt);
      }
      e.x = THREE.MathUtils.clamp(e.x, e.xmin, e.xmax);
      // contact with squad
      const ex = (e.x - sq.x) / (sq.rx + 0.2), ez = (e.z - sq.z) / (sq.rz + 0.2);
      if (ex * ex + ez * ez < 1 && (sq.laneIdx < 0 || !e.lane || sq.laneIdx === 1)) {
        burst(e.x, 0.6, e.z, 5, 0.25, 0.25, 0.28);
        G.enemies[i] = G.enemies[G.enemies.length - 1];
        G.enemies.pop();
        killSoldiers(e.cost, e.x, e.z);
        sfx.hit();
        if (state !== 'play') return;
        continue;
      }
      if (e.z > G.viewBottomZ + 1.5) { // walked off the bottom of the screen
        G.enemies[i] = G.enemies[G.enemies.length - 1];
        G.enemies.pop();
        continue;
      }
    }
    if (e.z > sq.z - BULLET_RANGE - 3) {
      const k = cellKey(e.z);
      let arr = grid.get(k);
      if (!arr) { arr = []; grid.set(k, arr); }
      arr.push(e);
    }
  }

  // --- boss ---
  const boss = G.boss;
  if (boss && !boss.dead) {
    const dz = sq.z - boss.z;
    if (!boss.active && dz < 40) {
      boss.active = true;
      banner(`BOSS: ${boss.name}`);
      sfx.drums();
      hud.bossBar.classList.remove('hidden');
    }
    if (boss.active) {
      boss.update(dt, time);
      if (state !== 'play' && state !== 'won') return;
      const pct = Math.max(0, boss.hp / boss.maxHp);
      hud.bossFill.style.width = `${pct * 100}%`;
      hud.bossHp.textContent = String(Math.ceil(Math.max(0, boss.hp)));
      const [bx, by] = toScreen(boss.x, boss.barHeight, boss.z);
      hud.bossBar.style.transform = `translate(${bx}px, ${by}px) translate(-50%, -50%)`;
    }
    boss.flash(dt);
  } else if (boss && boss.dead) {
    boss.deathUpdate(dt);
  }

  // --- hazards + short-lived effects ---
  hazards.update(dt, time);
  for (let i = G.anims.length - 1; i >= 0; i--) if (!G.anims[i](dt)) G.anims.splice(i, 1);
  if (state === 'lost') return;

  // --- shooting ---
  if (state === 'play' && G.count > 0) {
    G.fireAcc += dt;
    const step = 0.075;
    while (G.fireAcc >= step) {
      G.fireAcc -= step;
      const wpn = WEAPONS[G.weapon];
      const shooters = Math.min(G.soldiers.length, Math.max(1, Math.round(14 * wpn.rate * Q.shooterScale)));
      const dmg = (G.count * DPS_PER_SOLDIER * wpn.rate * step) / Math.max(1, shooters);
      for (let k = 0; k < shooters; k++) {
        if (G.bullets.length >= MAX_BULLETS) break;
        const s = G.soldiers[(Math.random() * G.soldiers.length) | 0];
        G.bullets.push({ x: s.x + 0.14, z: s.z - 0.45 - Math.random() * 0.3, d: dmg, life: BULLET_RANGE / BULLET_SPEED });
      }
      sfx.shot();
    }
  }

  // --- bullets ---
  let bi = 0;
  const bc = WEAPONS[G.weapon].bullet;
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    const z0 = b.z;
    b.z -= BULLET_SPEED * dt;
    b.life -= dt;
    let dead = b.life <= 0;
    // enemies
    if (!dead) {
      for (let k = cellKey(b.z) - 1; k <= cellKey(z0) + 1 && !dead; k++) {
        const arr = grid.get(k);
        if (!arr) continue;
        for (let j = 0; j < arr.length; j++) {
          const e = arr[j];
          if (e.hp <= 0) continue;
          const hw = 0.3 * e.s;
          if (Math.abs(e.x - b.x) < hw && e.z < z0 + 0.3 && e.z > b.z - 0.3) {
            const take = Math.min(e.hp, b.d);
            e.hp -= take; b.d -= take;
            e.flash = 0.08;
            if (e.hp <= 0.001) {
              e.hp = 0;
              burst(e.x, 0.6, e.z, 4, 0.25, 0.25, 0.28); // swatted
            }
            if (b.d <= 0.001) { dead = true; break; }
          }
        }
      }
    }
    // turrets / barrels
    if (!dead && hazards.bulletHit(b.x, z0, b.z, b.d)) dead = true;
    // growing gates: shooting a +/- panel raises its value
    if (!dead) {
      for (const g of G.gates) {
        if (!g.grow || g.used || !(g.z < z0 && g.z > b.z - 0.3)) continue;
        const n = g.sides.length;
        const sd = g.sides[THREE.MathUtils.clamp(Math.floor(((b.x + ROAD_HALF) / (ROAD_HALF * 2)) * n), 0, n - 1)];
        if (sd.g.op !== '+' && sd.g.op !== '-') break;
        dead = true;
        sd.dmg += b.d;
        const need = Math.max(4 + G.D * 1.5, G.count * 0.4);
        while (sd.dmg >= need) {
          sd.dmg -= need;
          if (sd.g.op === '+') sd.g.v++;
          else if (--sd.g.v <= 0) { sd.g.op = '+'; sd.g.v = 1; }
          sd.dirty = true;
        }
        break;
      }
    }
    // barriers
    if (!dead) {
      for (const br of G.barriers) {
        if (!br.alive) continue;
        if (b.x > br.x0 && b.x < br.x1 && br.z < z0 && br.z > b.z - 0.3) {
          br.hp -= b.d; br.dirty = true; br.shakeT = 0.1;
          dead = true;
          if (Math.random() < 0.3) burst(b.x, 1, br.z + 0.4, 1, 1, 0.85, 0.3, 2);
          if (br.hp <= 0) { breakBarrier(br); sfx.boom(); }
          break;
        }
      }
    }
    // boss
    if (!dead && boss && boss.active && !boss.dead && boss.inFront()) {
      if (Math.abs(b.x - boss.x) < boss.halfWidth && boss.z < z0 + 0.5 && boss.z > b.z - 0.8) {
        boss.hp -= b.d;
        boss.flashT = 0.06;
        dead = true;
        if (Math.random() < 0.25) burst(b.x, 1 + Math.random() * 2.5, boss.z + 0.8, 1, 1, 0.8, 0.3, 2);
        if (boss.hp <= 0) killBoss();
      }
    }
    if (dead) { G.bullets[i] = G.bullets[G.bullets.length - 1]; G.bullets.pop(); continue; }
    setInst(bulletMesh, bi, b.x, 0.47, b.z, 1);
    const kc = G.weapon === 3 ? KENTE_COLORS[i % 3] : bc;
    setCol(bulletMesh, bi++, kc[0], kc[1], kc[2]);
  }
  bulletMesh.count = bi;
  bulletMesh.instanceMatrix.needsUpdate = true;
  bulletMesh.instanceColor.needsUpdate = true;

  // remove shot enemies & draw
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.hp <= 0) { G.enemies[i] = G.enemies[G.enemies.length - 1]; G.enemies.pop(); continue; }
  }
  drawEnemies(sq, time, dt, true);

  // barrier labels (throttled) + shake
  for (const br of G.barriers) {
    if (!br.alive) continue;
    if (br.dirty) { br.label.redraw(br.hp); br.dirty = false; }
    if (br.shakeT > 0) { br.shakeT -= dt; br.mesh.position.x = (br.x0 + br.x1) / 2 + (Math.random() - 0.5) * 0.08; }
  }

  // --- particles ---
  let pi = 0;
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.t += dt;
    if (p.t >= p.life) { G.particles[i] = G.particles[G.particles.length - 1]; G.particles.pop(); continue; }
    p.vy -= 14 * dt;
    p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
    const s = p.s * (1 - p.t / p.life);
    setInst(particleMesh, pi, p.x, p.y, p.z, s, p.t * 5);
    setCol(particleMesh, pi, p.r, p.g, p.b);
    pi++;
  }
  particleMesh.count = pi;
  particleMesh.instanceMatrix.needsUpdate = true;
  particleMesh.instanceColor.needsUpdate = true;

  // --- end of level ---
  if (state === 'won') {
    G.endTimer += dt;
  }

  // --- HUD ---
  hud.progress.style.width = `${Math.min(100, (-sq.z / G.lengthZ) * 100)}%`;
  hud.count.textContent = String(G.count);
  const [cx, cy] = toScreen(sq.x, 1.6, sq.z - sq.rz);
  hud.count.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -100%)`;
}

function breakBarrier(b) {
  b.alive = false;
  if (b.weapon !== undefined) setWeapon(Math.max(G.weapon, b.weapon), false, (b.x0 + b.x1) / 2, b.z);
  b.hp = 0;
  b.mesh.visible = false;
  const cx = (b.x0 + b.x1) / 2;
  for (let i = 0; i < 4; i++) burst(cx + (i - 1.5), 0.8, b.z, 6, 0.4, 0.42, 0.46, 7);
  burst(cx, 0.8, b.z, 10, 0.96, 0.77, 0.1, 6);
  G.shake = Math.max(G.shake, 0.2);
}

function setWeapon(w, silent, x, z) {
  const changed = w !== G.weapon;
  G.weapon = w;
  soldierMeshes.forEach((m, r) => { m.geometry = soldierGeos[w][r]; });
  bulletMesh.geometry = bulletGeos[w];
  const wpn = WEAPONS[w];
  hud.weapon.textContent = `${wpn.icon} ${wpn.name}` + (w > 0 ? ` ×${wpn.rate}` : '');
  hud.weapon.dataset.tier = String(w);
  if (!silent && changed) {
    banner(`${wpn.name}! FIRE RATE ×${wpn.rate}`);
    floatText(wpn.name, x, 2.5, z, 'good');
    sfx.gain();
    hud.weapon.classList.remove('pop'); void hud.weapon.offsetWidth; hud.weapon.classList.add('pop');
  }
}

function killBoss() {
  const boss = G.boss;
  boss.dead = true;
  boss.hp = 0;
  hud.bossBar.classList.add('hidden');
  G.shake = 0.6;
  sfx.boom();
  for (let i = 0; i < 6; i++) burst(boss.x + (Math.random() - 0.5) * 2, 1 + Math.random() * 3, boss.z, 14, 1, 0.55 + Math.random() * 0.3, 0.1, 9);
  win();
}

// ---------------- game flow ----------------
function show(el) { el.classList.remove('hidden'); }
function hide(el) { el.classList.add('hidden'); }

function startGame() {
  sfx.unlock();
  hud.count.classList.remove('hidden');
  hide(hud.start); hide(hud.win); hide(hud.lose);
  newGame(level);
  state = 'play';
  hud.pause.classList.remove('hidden');
  banner(G.d.newElement ? `LEVEL ${level}\nNEW: ${G.d.newElement}` : `LEVEL ${level}\n${THEMES[G.d.theme].title}`);
}

function win() {
  if (state !== 'play') return;
  state = 'won';
  hud.pause.classList.add('hidden');
  sfx.win();
  const survivors = G.count;
  // how well did it go? survivors compared with the biggest the squad got in this level
  const kept = survivors / Math.max(1, G.peak);
  adjustSkill(kept >= 0.6 ? 0.08 : kept >= 0.3 ? 0.03 : -0.04);
  level++;
  localStorage.setItem('level', String(level));
  setTimeout(() => {
    hud.winText.textContent = `${survivors} troopers survived`;
    show(hud.win);
  }, 1400);
}

function lose() {
  if (state !== 'play') return;
  state = 'lost';
  hud.pause.classList.add('hidden');
  G.count = 0;
  G.soldiers.length = 0;
  soldierMeshes.forEach((m) => { m.count = 0; });
  sfx.lose();
  const pct = Math.round(Math.min(100, (-G.squad.z / G.lengthZ) * 100));
  adjustSkill(pct < 50 ? -0.15 : -0.1); // the next try is a bit easier
  setTimeout(() => {
    hud.loseText.textContent = `You made it ${pct}% of the way. The next try will be a bit easier.`;
    show(hud.lose);
  }, 900);
}

function applyQuality() {
  renderer.setPixelRatio(Q.pixelRatio);
  resize();
  scene.fog.near = lowQ ? 35 : 45;
  scene.fog.far = lowQ ? 80 : 120;
  camera.far = lowQ ? 120 : 220;
  camera.updateProjectionMatrix();
  if (G) applyTheme(THEMES[G.d.theme], G.L);
  if (G) rebuildFormation();
  hud.quality.textContent = { auto: lowQ ? 'AUTO·LOW' : 'AUTO', high: 'HIGH', low: 'LOW' }[qualityMode];
}
function setQualityMode(mode) {
  qualityMode = mode;
  localStorage.setItem('quality', mode);
  lowQ = mode === 'low';
  perf.frames = 0; perf.slow = 0;
  applyQuality();
}
// auto mode: watch the frame time while playing; ~3 s of < ~35 fps switches to low quality
const perf = { frames: 0, slow: 0, avg: 1 / 60 };
function autoQuality(rawDt) {
  if (qualityMode !== 'auto' || lowQ || state !== 'play' || document.hidden) return;
  perf.avg += (rawDt - perf.avg) * 0.05;
  perf.frames += rawDt; // seconds of play observed
  if (perf.frames < 1.5) return; // ignore the start of a level (shader compile, GC)
  perf.slow = perf.avg > 1 / 35 ? perf.slow + rawDt : 0;
  if (perf.slow > 3) {
    lowQ = true;
    applyQuality();
    banner('LOW QUALITY MODE');
  }
}

// ---------------- pause menu ----------------
function toggleSound() {
  const muted = sfx.toggle();
  hud.mute.textContent = muted ? '🔇' : '🔊';
  syncPauseMenu();
}
function syncPauseMenu() {
  $('btn-sound').textContent = `SOUND: ${sfx.muted ? 'OFF' : 'ON'}`;
  $('btn-gfx').textContent = `GRAPHICS: ${{ auto: 'AUTO', high: 'HIGH', low: 'LOW' }[qualityMode]}`;
}
function pauseGame() {
  if (state !== 'play') return;
  state = 'paused';
  dragging = false;
  hud.pauseText.textContent = `LEVEL ${G.L} · ${G.count} troopers`;
  syncPauseMenu();
  hud.pauseScreen.querySelectorAll('.btn').forEach((b) => b.classList.remove('sel'));
  if (input.usingGamepad) $('btn-resume').classList.add('sel');
  hud.banner.classList.remove('show');
  show(hud.pauseScreen);
}
function resumeGame() {
  if (state !== 'paused') return;
  hide(hud.pauseScreen);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  state = 'play';
  last = performance.now();
}
function toMainMenu() {
  hide(hud.pauseScreen);
  state = 'menu';
  hud.count.classList.add('hidden');
  hud.pause.classList.add('hidden');
  newGame(level);
  hud.startLevel.textContent = `LEVEL ${level} · ${THEMES[G.d.theme].title}`;
  show(hud.start);
}
hud.pause.addEventListener('click', (e) => { e.stopPropagation(); sfx.unlock(); pauseGame(); });
$('btn-resume').addEventListener('click', resumeGame);
$('btn-restart').addEventListener('click', () => { hide(hud.pauseScreen); startGame(); });
$('btn-sound').addEventListener('click', toggleSound);
$('btn-gfx').addEventListener('click', () => {
  setQualityMode(QUALITY_MODES[(QUALITY_MODES.indexOf(qualityMode) + 1) % QUALITY_MODES.length]);
  syncPauseMenu();
});
$('btn-menu').addEventListener('click', toMainMenu);

// full reset: level, graphics and sound settings. Asks for a second tap first.
for (const btn of document.querySelectorAll('.reset-btn')) {
  const label = btn.textContent;
  let armed = -Infinity;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (performance.now() - armed < 4000) {
      localStorage.clear();
      location.reload();
      return;
    }
    armed = performance.now();
    btn.textContent = 'TAP AGAIN TO DELETE ALL PROGRESS';
    btn.classList.add('confirm');
    setTimeout(() => { btn.textContent = label; btn.classList.remove('confirm'); }, 4000);
  });
}

$('btn-play').addEventListener('click', startGame);
$('btn-next').addEventListener('click', startGame);
$('btn-retry').addEventListener('click', startGame);
hud.mute.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleSound();
});
hud.quality.addEventListener('click', (e) => {
  e.stopPropagation();
  setQualityMode(QUALITY_MODES[(QUALITY_MODES.indexOf(qualityMode) + 1) % QUALITY_MODES.length]);
});
applyQuality();

// ---------------- main loop ----------------
newGame(level); // show the level behind the menu
hud.startLevel.textContent = `LEVEL ${level} · ${THEMES[G.d.theme].title}`;
let last = performance.now();
let paused = false;
let timeScale = 1;
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  last = performance.now();
  if (document.hidden) pauseGame(); // back from the background: wait in the pause menu
});
window.addEventListener('blur', () => { if (state === 'play' && !input.usingGamepad) pauseGame(); });

function frame(now) {
  requestAnimationFrame(frame);
  if (paused) return;
  const rawDt = (now - last) / 1000;
  autoQuality(rawDt);
  const dt = Math.min(0.05, rawDt) * timeScale;
  last = now;
  const steer = input.poll();
  if (G && state === 'play' && steer) G.squad.tx += steer * KEY_STEER_SPEED * dt;
  if (G) {
    if (state === 'menu') {
      // idle: just animate the scene lightly
      G.squad.tx = Math.sin(now / 1200) * 1.5;
      const sq = G.squad;
      sq.x += (sq.tx - sq.x) * Math.min(1, dt * 3);
      updateIdle();
    } else if (state !== 'paused') {
      update(dt);
    }
    if (state !== 'paused') updateFloats(dt);
    // camera
    const sq = G.squad;
    const tx = sq.x * 0.35, tz = sq.z - camLead;
    camera.position.set(tx + CAM_DIR.x * camDist, CAM_DIR.y * camDist, tz + CAM_DIR.z * camDist);
    if (G.shake > 0) {
      G.shake -= dt;
      camera.position.x += (Math.random() - 0.5) * G.shake * 1.5;
      camera.position.y += (Math.random() - 0.5) * G.shake * 1.5;
    }
    camera.lookAt(tx, 0, tz);
    G.viewBottomZ = groundZAtScreenBottom();
  }
  renderer.render(scene, camera);
}

// z of the ground line along the bottom edge of the screen: things behind it are off screen
const _ray = new THREE.Raycaster(), _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _hit = new THREE.Vector3();
function groundZAtScreenBottom() {
  camera.updateMatrixWorld();
  let z = -Infinity;
  for (const x of [-1, 1]) {
    _ray.setFromCamera({ x, y: -1 }, camera);
    if (_ray.ray.intersectPlane(_plane, _hit)) z = Math.max(z, _hit.z);
  }
  return z === -Infinity ? G.squad.z + 30 : z;
}

function updateIdle() {
  // draw squad + enemies statically for the menu backdrop
  const sq = G.squad;
  for (const s of G.soldiers) { s.x = sq.x + s.ox; s.z = sq.z + s.oz; }
  drawSoldiers(null);
  squadShadow.position.set(sq.x, 0.02, sq.z);
  squadShadow.scale.set(sq.rx + 0.3, sq.rz + 0.3, 1);
  drawEnemies(sq, 0, 0, false);
  bulletMesh.count = 0; particleMesh.count = 0;
  hud.count.textContent = String(G.count);
  const [cx, cy] = toScreen(sq.x, 1.6, sq.z - sq.rz);
  hud.count.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -100%)`;
}

requestAnimationFrame(frame);

// Offline support for the web version only (not inside the Android/iOS app shell or the Windows app).
if (import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') &&
    !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// expose for debugging / automated checks
window.__game = { get G() { return G; }, hazards, get skill() { return skill; }, set skill(v) { skill = v; }, setWeapon: (w) => setWeapon(w, true), get state() { return state; }, set timeScale(v) { timeScale = v; }, setCount: (n) => setCount(n), get perf() { return { ...perf, qualityMode, lowQ }; } };
