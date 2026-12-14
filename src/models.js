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
export function makeSoldierGeometry(weapon = { gun: 0x30343c, len: 0.42, name: 'RIFLE' }) {
  const blue = 0x2f6fe0, dark = 0x1d2b4f, skin = 0xf2c49b, gun = weapon.gun;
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
