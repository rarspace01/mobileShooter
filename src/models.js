import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- helpers ----------
function paint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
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
  const gunParts = [part(new THREE.BoxGeometry(0.06, 0.07, L), gun, 0.14, 0.47, 0.04 - L / 2)];
  if (weapon.name === 'MINIGUN') {
    gunParts.push(part(new THREE.CylinderGeometry(0.07, 0.07, L * 0.8, 8), gun, 0.14, 0.47, 0.0 - L / 2, Math.PI / 2));
  } else if (weapon.name === 'SMG') {
    gunParts.push(part(new THREE.BoxGeometry(0.05, 0.14, 0.06), gun, 0.14, 0.38, -0.08));
  } else if (weapon.name === 'LASER') {
    gunParts.push(part(new THREE.BoxGeometry(0.1, 0.1, L * 0.6), 0x9ff4ff, 0.14, 0.5, -L / 2));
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

// Horde grunt: faces +Z (towards the player)
export function makeEnemyGeometry() {
  const red = 0xd8312b, pants = 0x6b3b22, skin = 0xe9b48a, hair = 0x8a2a10;
  return mergeGeometries([
    part(new THREE.BoxGeometry(0.13, 0.28, 0.14), pants, -0.08, 0.14, 0),
    part(new THREE.BoxGeometry(0.13, 0.28, 0.14), pants, 0.08, 0.14, 0),
    part(new THREE.CapsuleGeometry(0.18, 0.16, 3, 8), red, 0, 0.46, 0),
    part(new THREE.CapsuleGeometry(0.06, 0.2, 2, 6), skin, -0.22, 0.5, 0.12, 1.2, 0, 0.2),
    part(new THREE.CapsuleGeometry(0.06, 0.2, 2, 6), skin, 0.22, 0.5, 0.12, 1.2, 0, -0.2),
    part(new THREE.SphereGeometry(0.15, 10, 8), skin, 0, 0.74, 0),
    part(new THREE.SphereGeometry(0.155, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), hair, 0, 0.77, -0.02),
  ]);
}

export function makeBulletGeometry() {
  return paint(new THREE.BoxGeometry(0.07, 0.07, 0.55), 0xffffff); // tinted per weapon via instance colour
}

// ---------- Boss: a big brute built from parts so limbs can swing ----------
export function makeBoss(look = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacket = look.jacket ?? 0xc8322a;
  const jacketDark = new THREE.Color(jacket).multiplyScalar(0.7).getHex();
  const skin = 0xeab08a, pants = 0x3b3f4a, hair = 0xff8a1e, boot = 0x2a2a2a;

  const mk = (geo, color, x, y, z) => {
    const m = new THREE.Mesh(paint(geo, color), mat);
    m.position.set(x, y, z);
    return m;
  };

  // legs (pivot at hip)
  const legL = new THREE.Group(); legL.position.set(-0.45, 1.3, 0);
  legL.add(mk(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), pants, 0, -0.6, 0));
  legL.add(mk(new THREE.BoxGeometry(0.5, 0.3, 0.7), boot, 0, -1.15, 0.1));
  const legR = legL.clone(); legR.position.x = 0.45;
  body.add(legL, legR);

  // torso
  const torso = mk(new THREE.CapsuleGeometry(0.95, 0.7, 6, 14), jacket, 0, 2.35, 0);
  torso.scale.set(1.1, 1, 0.8);
  body.add(torso);
  const belt = mk(new THREE.CylinderGeometry(0.98, 0.98, 0.22, 16), 0x2b2b2b, 0, 1.6, 0);
  belt.scale.set(1.1, 1, 0.8);
  body.add(belt);
  const shirt = mk(new THREE.BoxGeometry(0.55, 0.9, 0.2), 0xf3f0e8, 0, 2.6, 0.72);
  body.add(shirt);

  // head
  const head = new THREE.Group(); head.position.set(0, 3.55, 0.05);
  head.add(mk(new THREE.SphereGeometry(0.55, 16, 12), skin, 0, 0, 0));
  head.add(mk(new THREE.BoxGeometry(0.7, 0.18, 0.2), skin, 0, -0.18, 0.42)); // jaw
  head.add(mk(new THREE.BoxGeometry(0.16, 0.08, 0.05), 0x222222, -0.18, 0.12, 0.52));
  head.add(mk(new THREE.BoxGeometry(0.16, 0.08, 0.05), 0x222222, 0.18, 0.12, 0.52));
  const mohawk = mk(new THREE.ConeGeometry(0.22, 0.9, 8), hair, 0, 0.6, -0.05);
  mohawk.rotation.x = -0.35;
  head.add(mohawk);
  const mohawk2 = mk(new THREE.ConeGeometry(0.18, 0.7, 8), hair, 0, 0.45, -0.4);
  mohawk2.rotation.x = -0.9;
  head.add(mohawk2);
  body.add(head);

  // arms (pivot at shoulder)
  const armL = new THREE.Group(); armL.position.set(-1.2, 2.9, 0);
  armL.add(mk(new THREE.CapsuleGeometry(0.3, 0.8, 4, 10), jacketDark, 0, -0.55, 0));
  armL.add(mk(new THREE.SphereGeometry(0.36, 12, 10), skin, 0, -1.25, 0.05));
  const armR = armL.clone(); armR.position.x = 1.2;
  body.add(armL, armR);

  // drop shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
  root.add(shadow);

  root.userData = { body, legL, legR, armL, armR, head, mat };
  return root;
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

// Warlock Totem: stacked masks with glowing eyes and a floating orb; faces +Z.
export function makeTotem(look = {}) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mk = partMaker(mat);
  const wood = look.color ?? 0x7a4a2a, woodDark = 0x4a2a14, paintC = 0x1f9e8f;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  body.add(mk(new THREE.CylinderGeometry(1.4, 1.7, 0.6, 8), 0x6b6f78, 0, 0.3, 0)); // stone base
  const eyeMat = glow(0xb84dff);
  const eyes = [];
  for (let i = 0; i < 3; i++) {
    const y = 1.2 + i * 1.35;
    const w = 1.7 - i * 0.15;
    body.add(mk(new THREE.BoxGeometry(w, 1.25, w), i % 2 ? woodDark : wood, 0, y, 0));
    body.add(mk(new THREE.BoxGeometry(w * 0.8, 0.18, 0.1), paintC, 0, y - 0.35, w / 2 + 0.02)); // mouth stripe
    body.add(mk(new THREE.ConeGeometry(0.15, 0.45, 4).rotateX(Math.PI / 2), woodDark, 0, y - 0.02, w / 2 + 0.2)); // nose
    for (const ex of [-0.32, 0.32]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), eyeMat);
      e.position.set(ex, y + 0.25, w / 2 + 0.03);
      body.add(e); eyes.push(e);
    }
  }
  // wings
  for (const sx of [-1, 1]) {
    const wing = mk(new THREE.BoxGeometry(1.6, 0.9, 0.18), paintC, sx * 1.55, 4.0, 0);
    wing.rotation.z = sx * 0.35;
    body.add(wing);
    body.add(mk(new THREE.BoxGeometry(1.0, 0.5, 0.2), 0xe8c050, sx * 2.25, 4.35, 0));
  }
  body.add(mk(new THREE.ConeGeometry(0.75, 0.9, 4), 0xe8c050, 0, 5.15, 0)); // crown
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), glow(0xc77dff));
  orb.position.set(0, 6.3, 0);
  body.add(orb);
  root.add(bossShadow(1.9));
  root.userData = { body, orb, eyes, eyeMat, mat };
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
export function makeSaw() {
  const g = new THREE.Group();
  const disc = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xc9ccd3 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3a3d44 });
  const red = new THREE.MeshLambertMaterial({ color: 0xd83a2a });
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 24).rotateX(Math.PI / 2), steel);
  disc.add(blade);
  for (let i = 0; i < 12; i++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.25, 4), steel);
    const a = (i / 12) * Math.PI * 2;
    t.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
    t.rotation.z = a - Math.PI / 2;
    disc.add(t);
  }
  disc.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 12).rotateX(Math.PI / 2), red));
  disc.position.y = 0.95;
  g.add(disc);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), dark)); // carriage
  g.userData = { disc };
  return g;
}

export function makeTurret() {
  const g = new THREE.Group();
  const metal = new THREE.MeshLambertMaterial({ color: 0x4a4f5a });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2e35 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 10), dark).translateY(0.3));
  const head = new THREE.Group(); head.position.y = 1.1;
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), metal));
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8).rotateX(Math.PI / 2), dark);
  gun.position.set(0, 0, 0.8);
  head.add(gun);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), red); eye.position.set(0, 0.25, 0.6);
  head.add(eye);
  g.add(head);
  g.userData = { head, metal };
  return g;
}

export function makeBarrel() {
  const g = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: 0xd8312b });
  const yellow = new THREE.MeshLambertMaterial({ color: 0xffcf2e });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 14), red).translateY(0.48));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.2, 14), yellow).translateY(0.55));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 14), yellow).translateY(0.97));
  return g;
}
