import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- helpers ----------
export function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  return paint(geo, hex);
}

// ---------- characters (single merged geometry, vertex coloured) ----------
// Player trooper: faces -Z (forward, away from camera)
// Squad ranks: when the squad is bigger than what is drawn, 10 troopers merge into one of the next rank.
export const RANKS = [
  { value: 1, color: 0x2f6fe0, dark: 0x1d2b4f, scale: 1 },       // blue
  { value: 10, color: 0x2fbf4f, dark: 0x1a5a2a, scale: 1.12 },   // green
  { value: 100, color: 0xf2c418, dark: 0x6b5300, scale: 1.24 },  // yellow
  { value: 1000, color: 0xe8352b, dark: 0x5a1010, scale: 1.36 }, // red
];

export function makeSoldierGeometry(weapon = { gun: 0x30343c, len: 0.42, name: 'RIFLE' }, rank = RANKS[0]) {
  const blue = rank.color, dark = rank.dark, skin = 0xf2c49b, gun = weapon.gun;
  const L = weapon.len;
  let gunParts;
  if (weapon.name === 'SLINGSHOT') { // wooden Y fork with a rubber band
    gunParts = [
      part(new THREE.BoxGeometry(0.05, 0.05, 0.2), gun, 0.14, 0.47, -0.12),
      part(new THREE.BoxGeometry(0.04, 0.14, 0.04), gun, 0.09, 0.55, -0.22, 0, 0, 0.35),
      part(new THREE.BoxGeometry(0.04, 0.14, 0.04), gun, 0.19, 0.55, -0.22, 0, 0, -0.35),
      part(new THREE.BoxGeometry(0.16, 0.02, 0.02), 0xc8322a, 0.14, 0.6, -0.22),
    ];
  } else if (weapon.name === 'PURE WATER') { // a bag of water sachets
    gunParts = [
      part(new THREE.BoxGeometry(0.16, 0.14, 0.22), 0xeaf6ff, 0.16, 0.45, -0.12),
      part(new THREE.BoxGeometry(0.17, 0.04, 0.23), gun, 0.16, 0.45, -0.12),
    ];
  } else if (weapon.name === 'COCOA CANNON') { // wooden tube loaded with a cocoa pod
    gunParts = [
      part(new THREE.CylinderGeometry(0.07, 0.08, L, 8), gun, 0.14, 0.47, 0.04 - L / 2, Math.PI / 2),
      part(new THREE.SphereGeometry(0.075, 8, 6), 0xf0a02a, 0.14, 0.47, 0.02 - L),
    ];
  } else { // KENTE BEAM: gold tube with green / red rings
    gunParts = [part(new THREE.CylinderGeometry(0.06, 0.06, L, 8), gun, 0.14, 0.47, 0.04 - L / 2, Math.PI / 2)];
    for (let i = 0; i < 3; i++) gunParts.push(part(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8), i % 2 ? 0xc8322a : 0x2f8a3a, 0.14, 0.47, -0.08 - i * 0.14, Math.PI / 2));
  }
  const g = mergeGeometries([
    ...gunParts,
    part(new THREE.BoxGeometry(0.13, 0.28, 0.14), dark, -0.08, 0.14, 0),
    part(new THREE.BoxGeometry(0.13, 0.28, 0.14), dark, 0.08, 0.14, 0),
    part(new THREE.CapsuleGeometry(0.17, 0.16, 3, 8), blue, 0, 0.46, 0),
    part(new THREE.SphereGeometry(0.14, 10, 8), skin, 0, 0.72, 0),
    part(new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), blue, 0, 0.75, 0),
    part(new THREE.BoxGeometry(0.1, 0.1, 0.1), blue, 0.14, 0.47, -0.02),
  ]);
  return g;
}

// Swarm mosquito (striped like an Aedes): faces +Z (towards the player), hovers above the road.
// Tough ones are drawn bigger and tinted brown (tsetse flies).
export function makeEnemyGeometry() {
  const dark = 0x2a2a30, white = 0xe8e8ea, leg = 0x1a1a1e, wing = 0xcfd8e0, eye = 0xb8201a;
  const parts = [
    part(new THREE.CapsuleGeometry(0.07, 0.3, 3, 8), dark, 0, 0.62, -0.2, Math.PI / 2 - 0.35), // abdomen
    part(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8), white, 0, 0.6, -0.14, Math.PI / 2 - 0.35),
    part(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), white, 0, 0.64, -0.26, Math.PI / 2 - 0.35),
    part(new THREE.SphereGeometry(0.1, 8, 6), dark, 0, 0.7, 0.05), // thorax
    part(new THREE.BoxGeometry(0.05, 0.02, 0.1), white, 0, 0.79, 0.05),
    part(new THREE.SphereGeometry(0.065, 8, 6), dark, 0, 0.72, 0.17), // head
    part(new THREE.SphereGeometry(0.035, 6, 4), eye, -0.04, 0.74, 0.21),
    part(new THREE.SphereGeometry(0.035, 6, 4), eye, 0.04, 0.74, 0.21),
    part(new THREE.CylinderGeometry(0.008, 0.012, 0.28, 4), leg, 0, 0.66, 0.34, Math.PI / 2 + 0.35), // proboscis
  ];
  for (const sx of [-1, 1]) { // wings
    const w = new THREE.SphereGeometry(0.1, 8, 4).scale(0.9, 0.1, 2.4);
    w.rotateY(sx * 0.55); w.translate(sx * 0.16, 0.78, -0.08);
    parts.push(paint(w, wing));
    for (let k = 0; k < 3; k++) { // long dangling legs
      const l = new THREE.CylinderGeometry(0.008, 0.008, 0.5, 3);
      l.translate(0, -0.25, 0);
      l.rotateZ(sx * 0.55); l.rotateX((k - 1) * 0.45);
      l.translate(sx * 0.05, 0.68, 0.05 - (k - 1) * 0.05);
      parts.push(paint(l, leg));
    }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// Giant cockroach (the big, tough swarm members); faces +Z
export function makeCockroachGeometry() {
  const shell = 0x6b3a1e, shellDark = 0x3e2010, leg = 0x2a160a;
  const parts = [
    part(new THREE.SphereGeometry(0.42, 12, 8).scale(0.75, 0.32, 1.25), shell, 0, 0.2, -0.05),
    part(new THREE.BoxGeometry(0.02, 0.05, 0.9), shellDark, 0, 0.33, -0.05), // wing seam
    part(new THREE.SphereGeometry(0.2, 10, 6).scale(1.2, 0.5, 0.8), 0x8a5a2a, 0, 0.2, 0.45), // shield
    part(new THREE.SphereGeometry(0.09, 8, 6), shellDark, 0, 0.17, 0.6),
  ];
  for (const sx of [-1, 1]) {
    const ant = new THREE.CylinderGeometry(0.008, 0.012, 0.7, 4);
    ant.translate(0, 0.35, 0); ant.rotateX(1.2); ant.rotateZ(sx * -0.4);
    ant.translate(sx * 0.04, 0.2, 0.62);
    parts.push(paint(ant, leg));
    for (let k = 0; k < 3; k++) {
      const l = new THREE.CylinderGeometry(0.02, 0.015, 0.42, 4);
      l.translate(0, -0.21, 0); l.rotateZ(sx * 1.0); l.rotateY((k - 1) * -0.5 * sx);
      l.translate(sx * 0.22, 0.2, 0.3 - k * 0.3);
      parts.push(paint(l, leg));
    }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// projectiles, tinted per weapon via instance colour
export function makeBulletGeometry(shape = 'pebble') {
  if (shape === 'pebble') return paint(new THREE.DodecahedronGeometry(0.09), 0xffffff);
  if (shape === 'sachet') return paint(new THREE.BoxGeometry(0.2, 0.05, 0.26), 0xffffff);
  if (shape === 'pod') return paint(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 1, 1.9), 0xffffff);
  return paint(new THREE.BoxGeometry(0.08, 0.08, 0.9), 0xffffff); // kente beam
}

// ---------- canvas labels ----------
export function makeLabel(w, h, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const label = {
    canvas, ctx, tex,
    draw(...args) { ctx.clearRect(0, 0, w, h); drawFn(ctx, w, h, ...args); tex.needsUpdate = true; },
  };
  return label;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function outlinedText(ctx, text, x, y, size, fill = '#fff', stroke = '#1b2440') {
  ctx.font = `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function hazardStripes(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#f5c518'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#1a1a1a';
  for (let i = -h; i < w + h; i += h * 1.4) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h * 0.7, y + h);
    ctx.lineTo(x + i + h * 1.4, y);
    ctx.lineTo(x + i + h * 0.7, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}


// ---------- extra bosses ----------
function partMaker(mat) {
  return (geo, color, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(paint(geo, color), mat);
    m.position.set(x, y, z);
    return m;
  };
}
function bossShadow(r) {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(r, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
  return shadow;
}
const glow = (color) => new THREE.MeshBasicMaterial({ color });

// Iron Tank: faces +Z. userData.turret yaws, userData.barrel recoils.
export function makeTank(look = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = partMaker(mat);
  const hull = look.color ?? 0x5d6b3a;
  const hullDark = new THREE.Color(hull).multiplyScalar(0.65).getHex();
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  for (const sx of [-1.35, 1.35]) {
    body.add(mk(new THREE.BoxGeometry(0.7, 0.9, 4.4), 0x2a2a2e, sx, 0.45, 0));
    for (let i = 0; i < 5; i++) body.add(mk(new THREE.CylinderGeometry(0.32, 0.32, 0.75, 12).rotateZ(Math.PI / 2), 0x55585f, sx, 0.4, -1.6 + i * 0.8));
  }
  body.add(mk(new THREE.BoxGeometry(2.4, 0.9, 4.0), hull, 0, 1.15, 0));
  body.add(mk(new THREE.BoxGeometry(2.6, 0.25, 4.3), hullDark, 0, 1.6, 0));
  body.add(mk(new THREE.BoxGeometry(1.8, 0.5, 0.4), hullDark, 0, 1.0, 2.05)); // front plate
  const turret = new THREE.Group(); turret.position.set(0, 1.75, -0.2);
  turret.add(mk(new THREE.CylinderGeometry(1.0, 1.15, 0.8, 16), hull, 0, 0.4, 0));
  turret.add(mk(new THREE.BoxGeometry(0.5, 0.35, 0.6), hullDark, 0.55, 0.95, -0.3)); // hatch
  const barrel = new THREE.Group(); barrel.position.set(0, 0.45, 0.6);
  barrel.add(mk(new THREE.CylinderGeometry(0.17, 0.2, 2.6, 10).rotateX(Math.PI / 2), 0x3a3f33, 0, 0, 1.3));
  barrel.add(mk(new THREE.CylinderGeometry(0.26, 0.26, 0.45, 10).rotateX(Math.PI / 2), 0x2a2a2e, 0, 0, 2.6));
  turret.add(barrel);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), glow(0xff3b2f)); eye.position.set(-0.45, 0.6, 0.95);
  turret.add(eye);
  body.add(turret);
  root.add(bossShadow(2.6));
  root.userData = { body, turret, barrel, mat, muzzleY: 2.2 };
  return root;
}

// Rampage Bull: armoured four-legged charger; faces +Z.
export function makeBull(look = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = partMaker(mat);
  const hide = look.color ?? 0x5a3424, armor = 0x7c818c, horn = 0xf1e6cf;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const torso = mk(new THREE.CapsuleGeometry(1.05, 2.0, 6, 14).rotateX(Math.PI / 2), hide, 0, 1.9, 0);
  torso.scale.set(1.05, 1, 1);
  body.add(torso);
  body.add(mk(new THREE.SphereGeometry(1.15, 14, 10), hide, 0, 2.15, 0.9)); // shoulder hump
  body.add(mk(new THREE.BoxGeometry(2.0, 0.3, 2.2), armor, 0, 3.05, 0.2)); // back armour
  body.add(mk(new THREE.BoxGeometry(1.6, 0.25, 1.4), armor, 0, 2.95, -1.4));
  const head = new THREE.Group(); head.position.set(0, 2.0, 2.15);
  head.add(mk(new THREE.BoxGeometry(1.2, 1.0, 1.2), hide, 0, 0, 0.3));
  head.add(mk(new THREE.BoxGeometry(0.95, 0.6, 0.5), 0x3a2016, 0, -0.25, 0.95)); // snout
  head.add(mk(new THREE.BoxGeometry(1.25, 0.35, 0.9), armor, 0, 0.5, 0.25)); // helmet
  for (const sx of [-1, 1]) {
    const h1 = mk(new THREE.ConeGeometry(0.2, 1.1, 8), horn, sx * 0.85, 0.55, 0.35);
    h1.rotation.z = -sx * 1.1; h1.rotation.x = 0.4;
    head.add(h1);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xff2a1a));
    eye.position.set(sx * 0.4, 0.15, 0.92);
    head.add(eye);
  }
  head.add(mk(new THREE.TorusGeometry(0.18, 0.05, 6, 12), 0xd9b23a, 0, -0.5, 1.18)); // nose ring
  body.add(head);
  const legs = [];
  for (const [lx, lz] of [[-0.7, 1.2], [0.7, 1.2], [-0.7, -1.2], [0.7, -1.2]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 1.5, lz);
    leg.add(mk(new THREE.CylinderGeometry(0.28, 0.22, 1.3, 8), hide, 0, -0.65, 0));
    leg.add(mk(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 8), 0x2a2a2a, 0, -1.35, 0));
    body.add(leg); legs.push(leg);
  }
  const tail = mk(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), hide, 0, 2.2, -2.0);
  tail.rotation.x = -0.6;
  body.add(tail);
  root.add(bossShadow(2.0));
  root.userData = { body, head, legs, mat };
  return root;
}

// ---------- level hazards ----------
// rolling cocoa pod or coconut sweeping across the road (userData.disc rolls around z)
export function makeSaw(kind = 'pod') {
  const g = new THREE.Group();
  const disc = new THREE.Group();
  if (kind === 'pod') {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10).scale(1, 1, 1.5), new THREE.MeshLambertMaterial({ color: 0xe89a2a }));
    disc.add(pod);
    const ridge = new THREE.MeshLambertMaterial({ color: 0xb8661a });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4).scale(1, 1, 9), ridge);
      r.position.set(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0);
      disc.add(r);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.35, 6).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5a3a1a }));
    stem.position.z = 1.2;
    disc.add(stem);
  } else {
    disc.add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), new THREE.MeshLambertMaterial({ color: 0x6b4a2a })));
    const dot = new THREE.MeshLambertMaterial({ color: 0x2a1a0e });
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 4), dot);
      d.position.set(Math.cos(i * 2.1) * 0.3, Math.sin(i * 2.1) * 0.3, 0.75);
      disc.add(d);
    }
    const hair = new THREE.MeshLambertMaterial({ color: 0x8a6a42 });
    for (let i = 0; i < 10; i++) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), hair);
      const a = (i / 10) * Math.PI * 2;
      h.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0);
      h.rotation.z = a;
      disc.add(h);
    }
  }
  disc.position.y = 0.85;
  g.add(disc);
  g.userData = { disc };
  return g;
}

// slingshot tower: wooden legs, platform and a big Y fork that turns towards the squad
export function makeTurret() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2e });
  const dark = new THREE.MeshLambertMaterial({ color: 0x5a3a1e });
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), dark);
    leg.position.set(x, 0.55, z);
    g.add(leg);
  }
  const plat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.15, 1.6), wood);
  plat.position.y = 1.1;
  g.add(plat);
  const head = new THREE.Group(); head.position.y = 1.2;
  const fork = (x, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), wood); m.position.set(x, 0.75, 0.2); m.rotation.z = rz; return m; };
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), wood).translateY(0.25));
  head.add(fork(-0.22, 0.35), fork(0.22, -0.35));
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xc8322a }));
  band.position.set(0, 1.1, 0.2);
  head.add(band);
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2), new THREE.MeshLambertMaterial({ color: 0x8a8580 }));
  stone.position.set(0, 1.05, -0.1);
  head.add(stone);
  g.add(head);
  g.userData = { head, metal: wood };
  return g;
}

// rusty palm-oil / kerosene drum
export function makeBarrel() {
  const g = new THREE.Group();
  const drum = new THREE.MeshLambertMaterial({ color: 0xc8501e });
  const band = new THREE.MeshLambertMaterial({ color: 0x3a2a20 });
  const yellow = new THREE.MeshLambertMaterial({ color: 0xffcf2e });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 14), drum).translateY(0.48));
  for (const y of [0.22, 0.74]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.05, 14), band).translateY(y));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.16, 14), yellow).translateY(0.48));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), band).translateY(0.98).translateX(0.2));
  return g;
}

// ---------- pickups: Akan gold weight (small boards) and a carved stool (big boards) ----------
export function makeGoldWeight(big) {
  const brass = 0xd4a63a, dark = 0x9a7420;
  if (big) {
    return mergeGeometries([
      part(new THREE.BoxGeometry(0.7, 0.08, 0.36), brass, 0, 0.04, 0),
      part(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 8), dark, 0, 0.19, 0),
      part(new THREE.BoxGeometry(0.16, 0.22, 0.26), brass, -0.22, 0.19, 0),
      part(new THREE.BoxGeometry(0.16, 0.22, 0.26), brass, 0.22, 0.19, 0),
      part(new THREE.CylinderGeometry(0.45, 0.45, 0.36, 12, 1, false, Math.PI * 0.75, Math.PI * 0.5), brass, 0, 0.42, 0, Math.PI / 2, 0, Math.PI / 2),
    ].map((g) => (g.index ? g.toNonIndexed() : g)));
  }
  // small brass bird
  return mergeGeometries([
    part(new THREE.SphereGeometry(0.14, 8, 6), brass, 0, 0.16, 0),
    part(new THREE.SphereGeometry(0.08, 8, 6), brass, 0, 0.3, 0.1),
    part(new THREE.ConeGeometry(0.03, 0.08, 4), dark, 0, 0.3, 0.2, Math.PI / 2),
    part(new THREE.BoxGeometry(0.06, 0.08, 0.18), dark, 0, 0.18, -0.16, -0.5),
    part(new THREE.CylinderGeometry(0.05, 0.07, 0.06, 8), dark, 0, 0.03, 0),
  ].map((g) => (g.index ? g.toNonIndexed() : g)));
}

// ---------- Kente and Adinkra drawing for labels ----------
export function kenteBand(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#f2b705'; ctx.fillRect(x, y, w, h);
  const blk = h * 1.3;
  const cols = ['#1f7a3a', '#c8322a', '#1d1d1d', '#1f7a3a'];
  for (let i = 0, bx = x; bx < x + w; i++, bx += blk) {
    const c = cols[i % cols.length];
    if (i % 2 === 0) { // block of thin stripes
      for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? c : '#f2b705'; ctx.fillRect(bx + (k * blk) / 4, y, blk / 4, h); }
    } else { // checker block
      ctx.fillStyle = c; ctx.fillRect(bx, y + h * 0.2, blk, h * 0.6);
      ctx.fillStyle = '#f2b705'; ctx.fillRect(bx + blk * 0.35, y + h * 0.2, blk * 0.3, h * 0.6);
    }
  }
  ctx.restore();
}

// Sankofa (heart form): "go back and get it" — used on bonus boards
export function drawSankofa(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(size / 100, size / 100);
  ctx.strokeStyle = color; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.bezierCurveTo(-30, 18, -48, 0, -44, -24);
  ctx.bezierCurveTo(-40, -44, -12, -46, -6, -26);
  ctx.bezierCurveTo(-4, -16, -16, -12, -20, -20); // left curl
  ctx.moveTo(0, 42);
  ctx.bezierCurveTo(30, 18, 48, 0, 44, -24);
  ctx.bezierCurveTo(40, -44, 12, -46, 6, -26);
  ctx.bezierCurveTo(4, -16, 16, -12, 20, -20); // right curl
  ctx.moveTo(0, 42); ctx.lineTo(0, 50);
  ctx.moveTo(-12, 50); ctx.lineTo(12, 50);
  ctx.stroke();
  ctx.restore();
}

// Dwennimmen (ram's horns): strength with humility — used on weapon crates
export function drawDwennimmen(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(size / 100, size / 100);
  ctx.strokeStyle = color; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (let q = 0; q < 4; q++) {
    ctx.save();
    ctx.rotate((q * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(0, -40, 40, -46, 40, -20);
    ctx.bezierCurveTo(40, -6, 22, -6, 22, -18);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.restore();
}

// ---------- folklore bosses ----------
// Sasabonsam: tall hairy forest creature with long legs, hooked feet and leathery wings. Same pivots as the
// old brute (legL/legR/armL/armR/head/body) so the stomp animation code works on it.
export function makeSasabonsam(look = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = partMaker(mat);
  const fur = look.color ?? 0x3a2a22, furLight = 0x5a4232, wing = 0x7a2a22, horn = 0xe8dcc0;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  for (const sx of [-1, 1]) { // long legs with hooked feet
    const leg = new THREE.Group(); leg.position.set(sx * 0.5, 2.6, 0);
    leg.add(mk(new THREE.CylinderGeometry(0.2, 0.14, 1.5, 8), fur, 0, -0.75, 0));
    leg.add(mk(new THREE.CylinderGeometry(0.13, 0.1, 1.2, 8), furLight, 0, -1.95, 0.15));
    const hook = mk(new THREE.ConeGeometry(0.16, 0.7, 6), horn, 0, -2.45, 0.35);
    hook.rotation.x = Math.PI / 2 + 0.6;
    leg.add(hook);
    const hook2 = mk(new THREE.ConeGeometry(0.1, 0.45, 6), horn, 0, -2.5, -0.2);
    hook2.rotation.x = -Math.PI / 2 - 0.5;
    leg.add(hook2);
    body.add(leg);
    if (sx < 0) root.userData.legL = leg; else root.userData.legR = leg;
  }
  const torso = mk(new THREE.CapsuleGeometry(0.75, 1.0, 6, 12), fur, 0, 3.6, 0);
  torso.scale.set(1.1, 1, 0.85);
  body.add(torso);
  for (let i = 0; i < 8; i++) { // shaggy fur tufts
    const t = mk(new THREE.ConeGeometry(0.22, 0.6, 5), furLight, Math.cos(i * 0.8) * 0.75, 3.0 + (i % 3) * 0.4, Math.sin(i * 0.8) * 0.6);
    t.rotation.z = Math.cos(i * 0.8) * 1.6; t.rotation.x = Math.sin(i * 0.8) * 1.2;
    body.add(t);
  }
  for (const sx of [-1, 1]) { // wings
    const w = mk(new THREE.BoxGeometry(2.0, 1.4, 0.08), wing, sx * 1.6, 4.4, -0.5);
    w.rotation.z = sx * 0.45; w.rotation.y = sx * 0.3;
    body.add(w);
    const bone = mk(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), 0x2a1a14, sx * 1.6, 5.0, -0.48);
    bone.rotation.z = sx * 1.1;
    body.add(bone);
  }
  const head = new THREE.Group(); head.position.set(0, 5.0, 0.15);
  head.add(mk(new THREE.SphereGeometry(0.55, 14, 10), fur, 0, 0, 0));
  head.add(mk(new THREE.BoxGeometry(0.6, 0.25, 0.4), furLight, 0, -0.25, 0.35)); // snout
  for (const sx of [-1, 1]) {
    const h = mk(new THREE.ConeGeometry(0.1, 0.6, 6), horn, sx * 0.3, 0.55, -0.05);
    h.rotation.z = -sx * 0.4;
    head.add(h);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 }));
    eye.position.set(sx * 0.2, 0.08, 0.48);
    head.add(eye);
    const tooth = mk(new THREE.ConeGeometry(0.05, 0.18, 4), horn, sx * 0.12, -0.42, 0.52);
    tooth.rotation.x = Math.PI;
    head.add(tooth);
  }
  body.add(head);
  for (const sx of [-1, 1]) { // long arms with claws
    const arm = new THREE.Group(); arm.position.set(sx * 0.95, 4.2, 0);
    arm.add(mk(new THREE.CylinderGeometry(0.16, 0.12, 1.8, 8), fur, 0, -0.9, 0));
    for (let k = -1; k <= 1; k++) {
      const c = mk(new THREE.ConeGeometry(0.05, 0.35, 4), horn, k * 0.09, -1.95, 0.08);
      c.rotation.x = Math.PI;
      arm.add(c);
    }
    body.add(arm);
    if (sx < 0) root.userData.armL = arm; else root.userData.armR = arm;
  }
  root.add(bossShadow(1.4));
  Object.assign(root.userData, { body, head, mat });
  return root;
}

// Kwaku Ananse: the trickster spider of Akan stories, with a kente-patterned back
export function makeAnanse(look = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = partMaker(mat);
  const shell = look.color ?? 0x3a2a1e, legC = 0x2a1e16;
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 1.6; root.add(body);
  const abdomen = mk(new THREE.SphereGeometry(1.4, 16, 12), shell, 0, 0.4, -1.3);
  abdomen.scale.set(1, 0.85, 1.15);
  body.add(abdomen);
  const kc = [0xf2b705, 0x1f7a3a, 0xc8322a, 0xf2b705];
  kc.forEach((c, i) => { // kente stripes on the back
    const band = mk(new THREE.TorusGeometry(1.25 - Math.abs(i - 1.5) * 0.12, 0.09, 6, 20), c, 0, 0.45, -1.9 + i * 0.4);
    band.scale.set(1, 0.85, 1);
    body.add(band);
  });
  body.add(mk(new THREE.SphereGeometry(0.85, 14, 10), shell, 0, 0.3, 0.55)); // head / thorax
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd23a });
  const eyes = [];
  for (const [x, y, r] of [[-0.3, 0.6, 0.14], [0.3, 0.6, 0.14], [-0.15, 0.8, 0.09], [0.15, 0.8, 0.09]]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), eyeMat);
    e.position.set(x, y, 1.25);
    body.add(e); eyes.push(e);
  }
  for (const sx of [-1, 1]) { // fangs
    const f = mk(new THREE.ConeGeometry(0.08, 0.35, 5), 0xe8dcc0, sx * 0.18, 0.0, 1.3);
    f.rotation.x = Math.PI - 0.3;
    body.add(f);
  }
  const legs = [];
  for (let i = 0; i < 8; i++) {
    const sx = i < 4 ? -1 : 1, k = i % 4;
    const leg = new THREE.Group();
    leg.position.set(sx * 0.6, 0.3, 0.9 - k * 0.45);
    const upper = mk(new THREE.CylinderGeometry(0.09, 0.11, 1.6, 6), legC, 0, 0.8, 0);
    const knee = new THREE.Group(); knee.position.y = 1.6;
    knee.add(mk(new THREE.CylinderGeometry(0.06, 0.09, 2.2, 6), legC, 0, -1.1, 0));
    const hip = new THREE.Group();
    hip.add(upper, knee);
    hip.rotation.z = -sx * 0.9;
    knee.rotation.z = sx * 2.0;
    leg.add(hip);
    leg.rotation.y = sx * (0.5 - k * 0.33) * 1.1 + (sx < 0 ? 0 : 0);
    body.add(leg);
    legs.push({ leg, hip, knee, sx, k });
  }
  root.add(bossShadow(2.4));
  root.userData = { body, legs, eyes, eyeMat, mat };
  return root;
}

// small spiderling summoned by Ananse; faces +Z
export function makeSpiderlingGeometry() {
  const parts = [
    part(new THREE.SphereGeometry(0.22, 8, 6), 0x2a1e16, 0, 0.28, -0.12),
    part(new THREE.SphereGeometry(0.15, 8, 6), 0x3a2a1e, 0, 0.26, 0.15),
    part(new THREE.BoxGeometry(0.22, 0.04, 0.06), 0xf2b705, 0, 0.43, -0.12),
    part(new THREE.SphereGeometry(0.04, 6, 4), 0xffd23a, -0.06, 0.32, 0.28),
    part(new THREE.SphereGeometry(0.04, 6, 4), 0xffd23a, 0.06, 0.32, 0.28),
  ];
  for (let i = 0; i < 8; i++) {
    const sx = i < 4 ? -1 : 1, k = i % 4;
    parts.push(part(new THREE.BoxGeometry(0.42, 0.035, 0.035), 0x1a120c, sx * 0.25, 0.2, 0.15 - k * 0.12, 0, sx * (0.6 - k * 0.4), sx * -0.5));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}
