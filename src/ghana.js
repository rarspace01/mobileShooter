// Ghana-themed roadside scenery: one set of low-poly props per place, drawn as instanced meshes.
// Every prop is a single merged, vertex-coloured geometry with its origin on the ground and its
// front facing +Z; props on the left side of the road are turned to face the road.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, paint } from './models.js';
import { mulberry32 } from './level.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const S = (r, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs);
const merge = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));

// ---------- Accra ----------
function shopfront(wall, sign, roof = 0xa8553a) {
  return merge([
    part(B(3.2, 2.6, 2.2), wall, 0, 1.3, 0),
    part(B(3.3, 0.15, 2.6), roof, 0, 2.7, 0.15, 0.12), // corrugated roof
    part(B(3.3, 0.04, 0.3), wall, 0, 2.86, -0.6, 0.12), // painted roof trim
    part(B(1.0, 1.7, 0.05), 0x2b2420, -0.6, 0.85, 1.11), // doorway
    part(B(0.9, 0.7, 0.05), 0x3a4a5a, 0.85, 1.45, 1.11), // window
    part(B(2.9, 0.55, 0.08), 0xf7f2e8, 0, 2.25, 1.13), // hand-painted sign board
    part(B(2.9, 0.16, 0.09), sign, 0, 2.38, 1.14),
    part(B(1.2, 0.12, 0.09), sign, -0.6, 2.12, 1.14),
    part(B(0.8, 0.12, 0.09), 0x2b2b2b, 0.7, 2.12, 1.14),
  ]);
}
export function trotro(body, stripe) {
  const parts = [
    part(B(1.8, 1.25, 4.2), body, 0, 1.0, 0),
    part(B(1.82, 0.22, 4.22), stripe, 0, 0.9, 0),
    part(B(1.84, 0.45, 3.3), 0x2c3540, 0, 1.38, -0.25), // windows
    part(B(1.7, 0.45, 0.05), 0x2c3540, 0, 1.3, 2.11), // windscreen
    part(B(1.7, 0.08, 3.4), 0x4a4a4a, 0, 1.7, -0.2), // roof rack
    part(B(0.8, 0.4, 0.9), 0xd8452f, -0.3, 1.95, -1.0), // luggage
    part(B(0.7, 0.35, 0.8), 0x2f8fd0, 0.35, 1.92, 0.1),
    part(S(0.35), 0xf2c418, -0.2, 1.95, 1.0),
  ];
  for (const [x, z] of [[-0.9, 1.4], [0.9, 1.4], [-0.9, -1.4], [0.9, -1.4]]) parts.push(part(C(0.36, 0.36, 0.25, 10), 0x1e1e1e, x, 0.36, z, 0, 0, Math.PI / 2));
  return merge(parts);
}
function palm(h = 6, lean = 0.25) {
  const parts = [];
  const seg = 5;
  let x = 0, y = 0;
  for (let i = 0; i < seg; i++) {
    const a = lean * (i / seg) * 1.6;
    const l = h / seg;
    parts.push(part(C(0.16 - i * 0.012, 0.2 - i * 0.012, l * 1.05, 7), i % 2 ? 0x8a6a48 : 0x7a5c3c, x + Math.sin(a) * l / 2, y + Math.cos(a) * l / 2, 0, 0, 0, -a));
    x += Math.sin(a) * l; y += Math.cos(a) * l;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const f = B(0.5, 0.05, 2.6);
    f.translate(0, 0, 1.2);
    f.rotateX(0.45);
    f.rotateY(a);
    f.translate(x, y, 0);
    parts.push(paint(f, i % 2 ? 0x3f8a3a : 0x2f7a32));
  }
  for (let i = 0; i < 3; i++) parts.push(part(S(0.17), 0x6b4a22, x + Math.cos(i * 2.1) * 0.22, y - 0.2, Math.sin(i * 2.1) * 0.22));
  return merge(parts);
}

// ---------- Kumasi market ----------
export function stall(umbrella, cloth) {
  const parts = [
    part(B(2.2, 0.08, 1.4), 0x9a7048, 0, 0.9, 0), // table top
    part(B(2.0, 0.85, 1.2), cloth, 0, 0.45, 0),
    part(C(0.04, 0.04, 2.6, 5), 0x6b6b6b, 0, 1.3, 0),
    part(C(0.02, 1.7, 0.6, 8), umbrella, 0, 2.7, 0),
    part(C(1.7, 1.72, 0.05, 8), umbrella, 0, 2.39, 0),
  ];
  // goods: tomatoes, yams, oranges
  const goods = [0xd8312b, 0x8a5a2a, 0xf09020, 0x6aa83a];
  for (let i = 0; i < 9; i++) parts.push(part(S(0.13, 6, 5), goods[i % 4], -0.8 + (i % 5) * 0.4, 1.06, -0.3 + Math.floor(i / 5) * 0.5));
  return merge(parts);
}
export function goodsStack() {
  return merge([
    part(B(0.9, 0.6, 0.9), 0xb07a3a, 0, 0.3, 0),
    part(B(0.9, 0.6, 0.9), 0xa06a2a, 0.95, 0.3, 0.1),
    part(B(0.85, 0.6, 0.85), 0xc08848, 0.45, 0.9, 0),
    part(S(0.45, 8, 6), 0xd9c9a0, -0.85, 0.4, 0.3), // sacks
    part(S(0.42, 8, 6), 0xcbb98e, -0.95, 0.4, -0.5),
    part(C(0.35, 0.4, 0.5, 10), 0xe8c050, 1.6, 0.25, -0.6), // basket
  ]);
}

// ---------- northern savanna ----------
function baobab() {
  const parts = [part(C(0.75, 1.25, 4.2, 10), 0x9a8a78, 0, 2.1, 0)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const br = C(0.12, 0.22, 1.6, 6);
    br.translate(0, 0.8, 0);
    br.rotateZ(0.9);
    br.rotateY(a);
    br.translate(0, 4.1, 0);
    parts.push(paint(br, 0x8a7a68));
    parts.push(part(S(0.45, 6, 5), 0x6f8a3a, Math.cos(a) * 1.3, 4.9, -Math.sin(a) * 1.3));
  }
  return merge(parts);
}
function grass() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const c = C(0, 0.09, 0.7 + (i % 3) * 0.2, 4);
    c.rotateZ((i - 2) * 0.25);
    c.translate((i - 2) * 0.12, 0.35, (i % 2) * 0.1);
    parts.push(paint(c, i % 2 ? 0xd9b45a : 0xc9a24a));
  }
  return merge(parts);
}
// Sudano-Sahelian mud building: tapered walls, conical buttresses and wooden poles sticking out
function mudHouse() {
  const mud = 0xc08a55, mudDark = 0xa87545, wood = 0x6b4a2a;
  const parts = [part(C(1.75, 2.3, 3.0, 4), mud, 0, 1.5, 0, 0, Math.PI / 4)];
  for (const [x, z] of [[-1.4, 1.4], [1.4, 1.4], [-1.4, -1.4], [1.4, -1.4], [0, 1.6]]) {
    parts.push(part(C(0.12, 0.55, 3.9, 6), mudDark, x, 1.95, z));
  }
  for (let i = 0; i < 7; i++) parts.push(part(C(0.06, 0.06, 0.9, 5), wood, -1.35 + i * 0.45, 1.2 + (i % 2) * 0.9, 1.45, Math.PI / 2));
  for (let i = 0; i < 4; i++) parts.push(part(C(0.06, 0.06, 0.9, 5), wood, 1.6, 1.0 + i * 0.6, -0.9 + i * 0.6, 0, 0, Math.PI / 2));
  parts.push(part(B(0.7, 1.2, 0.1), 0x3a2a1a, 0.5, 0.6, 1.55)); // door
  return merge(parts);
}

// ---------- Kakum rainforest ----------
function rainTree(h = 9) {
  const parts = [part(C(0.35, 0.5, h, 8), 0x6a5038, 0, h / 2, 0)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    parts.push(part(B(0.12, 1.2, 0.9), 0x5a4230, Math.cos(a) * 0.5, 0.6, Math.sin(a) * 0.5, 0, -a)); // buttress roots
  }
  const greens = [0x2f6a2a, 0x3a7a32, 0x285a24];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    parts.push(part(S(1.5 + (i % 2) * 0.4, 8, 6), greens[i % 3], Math.cos(a) * 1.2, h + (i % 3) * 0.5, Math.sin(a) * 1.2));
  }
  return merge(parts);
}
function fern() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const f = B(0.25, 0.04, 1.3);
    f.translate(0, 0, 0.6);
    f.rotateX(-0.6);
    f.rotateY((i / 6) * Math.PI * 2);
    f.translate(0, 0.15, 0);
    parts.push(paint(f, i % 2 ? 0x3f8a3a : 0x4f9a42));
  }
  return merge(parts);
}
// rope-and-plank walkway high above the road, between two big trees
function canopyWalk() {
  const parts = [];
  const y = 8.2;
  for (let i = -26; i <= 26; i++) parts.push(part(B(0.32, 0.06, 0.9), 0x8a6a42, i * 0.38, y - Math.cos((i / 26) * Math.PI / 2) * 0.6, 0));
  for (const z of [-0.45, 0.45]) {
    parts.push(part(C(0.03, 0.03, 20, 4), 0xd9c9a0, 0, y + 0.6, z, 0, 0, Math.PI / 2));
    parts.push(part(C(0.03, 0.03, 20, 4), 0xd9c9a0, 0, y - 0.4, z, 0, 0, Math.PI / 2));
  }
  for (const x of [-10.5, 10.5]) {
    parts.push(part(C(0.5, 0.7, 11, 8), 0x6a5038, x, 5.5, 0));
    parts.push(part(B(1.6, 0.12, 1.6), 0x8a6a42, x, y, 0)); // platform
    parts.push(part(S(2.2, 8, 6), 0x2f6a2a, x, 11.5, 0));
  }
  return merge(parts);
}

// ---------- coast ----------
function canoe(a, b, c) {
  const hull = C(0.5, 0.35, 5.2, 8, 1);
  hull.rotateX(Math.PI / 2);
  hull.scale(1, 0.7, 1);
  const parts = [
    paint(hull.translate(0, 0.35, 0), a),
    part(B(1.02, 0.12, 4.6), b, 0, 0.55, 0),
    part(B(1.04, 0.1, 4.4), c, 0, 0.42, 0),
    part(C(0, 0.4, 0.9, 6), a, 0, 0.35, 2.9, Math.PI / 2),
    part(C(0, 0.4, 0.9, 6), a, 0, 0.35, -2.9, -Math.PI / 2),
    part(B(0.9, 0.06, 0.3), 0x6b4a2a, 0, 0.62, 0.8), // seats
    part(B(0.9, 0.06, 0.3), 0x6b4a2a, 0, 0.62, -0.8),
  ];
  return merge(parts);
}

// ---------- scenery placement ----------
// which props each place uses: geometries (variants), how far from the road, spacing along it, facing
function themeProps() {
  return {
    accra: [
      { geos: [shopfront(0xf2c14e, 0x2f6fe0), shopfront(0x4fa3d9, 0xd8312b, 0x8e9399), shopfront(0xe86a5a, 0x2f8a3a), shopfront(0x7cc47a, 0xf2c418, 0xb86a3a)], x: [9, 10], step: 3.6, face: true },
      { geos: [trotro(0xf4f0e6, 0x2f6fe0), trotro(0xf2c418, 0x2f8a3a)], x: [7.6, 7.8], step: 22, rand: 0.6, along: true },
      { geos: [palm(6.5), palm(5.2, 0.4)], x: [12, 28], step: 5, rand: 0.7 },
    ],
    kumasi: [
      { geos: [stall(0xd8312b, 0x2f6fe0), stall(0x2f8fd0, 0xf2c418), stall(0xf2c418, 0x2f8a3a), stall(0x2f8a3a, 0xd8312b)], x: [8.4, 9.4], step: 3.0, face: true },
      { geos: [goodsStack()], x: [10.5, 12], step: 6, rand: 0.7, face: true },
      { geos: [shopfront(0xe8d0a0, 0xd8312b), shopfront(0xa0c8e8, 0x2f8a3a)], x: [14, 15], step: 3.6, face: true },
      { geos: [palm(7)], x: [18, 30], step: 9, rand: 0.6 },
    ],
    savanna: [
      { geos: [baobab()], x: [11, 30], step: 11, rand: 0.8 },
      { geos: [mudHouse()], x: [12, 22], step: 16, rand: 0.6, face: true },
      { geos: [grass()], x: [7.5, 30], step: 0.9, rand: 1 },
    ],
    kakum: [
      { geos: [rainTree(9), rainTree(11), rainTree(7.5)], x: [8.5, 30], step: 2.2, rand: 1 },
      { geos: [fern()], x: [7.4, 12], step: 1.4, rand: 1 },
      { geos: [canopyWalk()], center: true, step: 120, rand: 0 },
    ],
    coast: [
      { geos: [palm(6.8, 0.35), palm(5.5, 0.5)], x: [9, 16], step: 3.5, rand: 0.8, right: true },
      { geos: [canoe(0xd8312b, 0xf2c418, 0x2f8a3a), canoe(0x2f6fe0, 0xf4f0e6, 0xd8312b), canoe(0xf2c418, 0x2f8a3a, 0x1d1d1d)], x: [9, 14], step: 7, rand: 0.8, left: true, randRot: true },
      { geos: [canoe(0x2f8a3a, 0xf2c418, 0xd8312b)], x: [9, 13], step: 14, rand: 0.6, right: true, randRot: true },
      { geos: [shopfront(0xf4f0e6, 0x2f8fd0)], x: [19, 21], step: 12, rand: 0.5, right: true, face: true },
    ],
  };
}

export function createScenery(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const props = themeProps();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 1400), new THREE.MeshLambertMaterial({ color: 0x2f8fc0 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-16 - 110, 0.02, -600);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1400), new THREE.MeshBasicMaterial({ color: 0xf4fbff }));
  surf.rotation.x = -Math.PI / 2;
  surf.position.set(-16.3, 0.03, -600);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();

  function build(theme, zFrom, zTo, seed, density = 1) {
    for (const c of [...group.children]) { group.remove(c); if (c.isInstancedMesh) c.dispose(); }
    const list = props[theme];
    if (!list) return;
    if (theme === 'coast') group.add(sea, surf);
    const rnd = mulberry32(seed);
    for (const pr of list) {
      const per = pr.geos.map(() => []);
      const step = pr.step / (pr.center ? 1 : density);
      for (let z = zFrom; z > zTo; z -= step) {
        const sides = pr.center ? [0] : pr.left ? [-1] : pr.right ? [1] : [-1, 1];
        for (const side of sides) {
          if (pr.rand !== undefined && rnd() > pr.rand && !pr.center) continue;
          const vi = Math.floor(rnd() * pr.geos.length);
          const x = pr.center ? 0 : side * (pr.x[0] + rnd() * (pr.x[1] - pr.x[0]));
          let rotY;
          if (pr.along) rotY = rnd() < 0.5 ? 0 : Math.PI;
          else if (pr.randRot) rotY = rnd() * Math.PI * 2;
          else if (pr.face) rotY = side < 0 ? Math.PI / 2 : -Math.PI / 2;
          else rotY = rnd() * Math.PI * 2;
          const sc = pr.face || pr.along || pr.center ? 1 : 0.8 + rnd() * 0.45;
          per[vi].push([x, z + (pr.center ? 0 : (rnd() - 0.5) * step * 0.5), rotY, sc]);
        }
      }
      pr.geos.forEach((geo, vi) => {
        const items = per[vi];
        if (!items.length) return;
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        items.forEach(([x, z, ry, sc], i) => {
          e.set(0, ry, 0); q.setFromEuler(e);
          m.compose(p.set(x, 0, z), q, s.set(sc, sc, sc));
          im.setMatrixAt(i, m);
        });
        im.computeBoundingSphere();
        group.add(im);
      });
    }
  }
  return { build, group };
}
