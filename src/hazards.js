// Level hazards (saw blades, spike traps, enemy turrets, explosive barrels) and telegraphed
// danger zones used by hazards and bosses. Talks to the game through the `api` object from main.js.
import * as THREE from 'three';
import { makeSaw, makeTurret, makeBarrel } from './models.js';
import { LANES } from './level.js';

const SAW_AMPLITUDE = 4.7;

export function createHazards(api) {
  let saws = [], spikes = [], turrets = [], shots = [], barrels = [], zones = [];

  // shared materials
  const zoneMat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false });
  const ringMat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const shotMat = new THREE.MeshLambertMaterial({ color: 0x8a8580 }); // slingshot stones
  const spikeMat = new THREE.MeshLambertMaterial({ color: 0xc9b860 }); // sharpened bamboo
  const plateMat = new THREE.MeshLambertMaterial({ color: 0x5a4632 });

  function build(d) {
    saws = []; spikes = []; turrets = []; shots = []; barrels = []; zones = [];
    const group = api.group;

    for (const sd of d.saws) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(12, 0.04, 1.4), new THREE.MeshLambertMaterial({ color: 0x6a4a30 })); // worn dirt track
      rail.position.set(0, 0.02, sd.z);
      group.add(rail);
      const obj = makeSaw(saws.length % 2 ? 'coconut' : 'pod');
      obj.position.set(0, 0, sd.z);
      group.add(obj);
      saws.push({ ...sd, obj, x: 0, cooldown: 0 });
    }

    for (const sp of d.spikes) {
      const grp = new THREE.Group();
      const fields = [];
      for (const li of sp.lanes) {
        const [a, b] = LANES[li];
        const plate = new THREE.Mesh(new THREE.BoxGeometry(b - a - 0.25, 0.08, sp.len), plateMat.clone());
        plate.position.set((a + b) / 2, 0.04, sp.z - sp.len / 2);
        grp.add(plate);
        // a grid of spikes as one instanced mesh
        const cols = 6, rows = 6;
        const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.01, 0.1, 0.8, 5), spikeMat, cols * rows);
        const m = new THREE.Matrix4();
        let i = 0;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          m.makeTranslation(a + 0.35 + (c + (r % 2) * 0.5) * ((b - a - 0.7) / cols), 0.35, sp.z - 0.35 - r * ((sp.len - 0.7) / (rows - 1)));
          inst.setMatrixAt(i++, m);
        }
        const spikesGrp = new THREE.Group();
        spikesGrp.add(inst);
        grp.add(spikesGrp);
        fields.push({ a, b, plate, spikesGrp });
      }
      api.group.add(grp);
      spikes.push({ ...sp, fields, t: sp.phase, cooldown: 0 });
    }

    for (const td of d.turrets) {
      const obj = makeTurret();
      obj.position.set(td.x, 0, td.z);
      api.group.add(obj);
      turrets.push({ ...td, maxHp: td.hp, obj, alive: true, fireT: 1 + Math.random(), flash: 0 });
    }

    for (const bd of d.barrels) {
      const obj = makeBarrel();
      obj.position.set(bd.x, 0, bd.z);
      api.group.add(obj);
      barrels.push({ ...bd, obj, hp: 3, alive: true });
    }
  }

  // ---------- telegraphed danger zones ----------
  // circle: { x, z, r }  rect: { x0, x1, z0, z1 }   onTrigger() runs when the warning time is up
  function addZone(z) {
    const color = z.color ?? 0xff2a1a;
    const grp = new THREE.Group();
    let fill;
    if (z.r) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(z.r * 0.92, z.r, 40), ringMat(color));
      ring.rotation.x = -Math.PI / 2;
      fill = new THREE.Mesh(new THREE.CircleGeometry(z.r, 40), zoneMat(color));
      fill.rotation.x = -Math.PI / 2;
      grp.add(ring, fill);
      grp.position.set(z.x, 0.05, z.z);
    } else {
      const w = z.x1 - z.x0, dz = z.z0 - z.z1;
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(w, dz), zoneMat(color));
      edge.material.opacity = 0.18;
      edge.rotation.x = -Math.PI / 2;
      fill = new THREE.Mesh(new THREE.PlaneGeometry(w, dz), zoneMat(color));
      fill.rotation.x = -Math.PI / 2;
      grp.add(edge, fill);
      grp.position.set((z.x0 + z.x1) / 2, 0.05, (z.z0 + z.z1) / 2);
    }
    api.group.add(grp);
    const zone = { ...z, grp, fill, t: 0 };
    zones.push(zone);
    return zone;
  }
  const inZone = (zn) => zn.r
    ? (x, z) => (x - zn.x) ** 2 + (z - zn.z) ** 2 < zn.r * zn.r
    : (x, z) => x > zn.x0 && x < zn.x1 && z < zn.z0 && z > zn.z1;

  function explode(x, z, r, { hurtSquad = true } = {}) {
    api.burst(x, 0.6, z, 18, 1, 0.55, 0.1, 8);
    api.burst(x, 0.6, z, 8, 0.35, 0.35, 0.35, 5);
    api.sfx.boom();
    api.shake(0.3);
    const G = api.G;
    for (const e of G.enemies) {
      if (e.hp > 0 && (e.x - x) ** 2 + (e.z - z) ** 2 < r * r) { e.hp = 0; api.burst(e.x, 0.6, e.z, 3, 0.25, 0.25, 0.28); }
    }
    if (hurtSquad) api.killInArea((sx, sz) => (sx - x) ** 2 + (sz - z) ** 2 < r * r, x, z);
  }

  function update(dt, time) {
    const G = api.G, sq = G.squad;
    const playing = api.state === 'play';

    // zones
    for (let i = zones.length - 1; i >= 0; i--) {
      const zn = zones[i];
      zn.t += dt;
      const k = Math.min(1, zn.t / zn.delay);
      zn.fill.scale.setScalar(zn.r ? k : 1);
      if (!zn.r) zn.fill.scale.set(1, k, 1);
      zn.fill.material.opacity = 0.25 + 0.35 * k + (k > 0.8 ? Math.sin(time * 40) * 0.1 : 0);
      if (zn.t >= zn.delay && !zn.done) {
        zn.done = true;
        if (playing && zn.onTrigger) zn.onTrigger(inZone(zn));
        api.group.remove(zn.grp);
        zones.splice(i, 1);
      }
    }

    // rolling cocoa pods / coconuts: sweep across the road, knock over troopers they touch
    for (const s of saws) {
      const px = s.x;
      s.x = Math.sin(time * s.speed + s.phase) * SAW_AMPLITUDE;
      s.obj.position.x = s.x;
      s.obj.userData.disc.rotation.z -= (s.x - px) / 0.8; // roll without slipping
      s.cooldown -= dt;
      if (playing && s.cooldown <= 0 && Math.abs(sq.z - s.z) < sq.rz + 1) {
        const n = api.killInArea((x, z) => Math.abs(x - s.x) < 0.8 && Math.abs(z - s.z) < 0.55, s.x, s.z);
        if (n) { s.cooldown = 0.25; api.burst(s.x, 0.6, s.z, 6, 0.9, 0.9, 0.95, 5); }
      }
    }

    // spikes: down -> warning -> up
    for (const sp of spikes) {
      sp.t = (sp.t + dt) % sp.period;
      const up = sp.t > sp.period - 0.8;
      const warn = !up && sp.t > sp.period - 1.4;
      const h = up ? 1 : warn ? 0.25 + Math.abs(Math.sin(time * 20)) * 0.1 : 0.02;
      for (const f of sp.fields) {
        f.spikesGrp.scale.y += (h - f.spikesGrp.scale.y) * Math.min(1, dt * 25);
        f.plate.material.color.setHex(up ? 0x8a2a20 : warn ? 0xc9781a : 0x5a4632);
      }
      sp.cooldown -= dt;
      if (playing && up && sp.cooldown <= 0) {
        const n = api.killInArea((x, z) => z < sp.z && z > sp.z - sp.len && sp.fields.some((f) => x > f.a && x < f.b), sq.x, sp.z - sp.len / 2);
        if (n) sp.cooldown = 0.3;
      }
    }

    // turrets: shoot at the squad while in range, until destroyed
    for (const t of turrets) {
      if (!t.alive) continue;
      const dz = sq.z - t.z;
      const head = t.obj.userData.head;
      head.rotation.y = Math.atan2(sq.x - t.x, sq.z - t.z);
      if (t.flash > 0) { t.flash -= dt; t.obj.userData.metal.emissive.setRGB(t.flash > 0 ? 0.4 : 0, 0, 0); }
      if (playing && dz < 30 && dz > 2) {
        t.fireT -= dt;
        if (t.fireT <= 0) {
          t.fireT = Math.max(0.8, 1.7 - G.D * 0.08);
          const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22), shotMat);
          mesh.position.set(t.x, 2.2, t.z + 0.4);
          api.group.add(mesh);
          const tx = sq.x, tz = sq.z;
          const len = Math.hypot(tx - t.x, tz - t.z) || 1;
          shots.push({ x: t.x, z: t.z + 0.8, vx: ((tx - t.x) / len) * 13, vz: ((tz - t.z) / len) * 13, life: len / 13 + 0.6, mesh });
        }
      }
      // walking into a standing turret costs troopers like a barrier
      if (playing && Math.abs(sq.x - t.x) < 1 + sq.rx * 0.5 && sq.z - sq.rz * 0.5 < t.z + 0.6 && sq.z - sq.rz * 0.5 > t.z - 0.6) {
        const cost = Math.ceil(t.hp / api.HP_PER_SOLDIER);
        destroyTurret(t);
        api.floatText(`-${Math.min(cost, G.count)}`, sq.x, 2, sq.z - 1, 'bad');
        api.killSoldiers(cost, sq.x, sq.z);
      }
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
      s.mesh.position.set(s.x, 1.0, s.z);
      const ex = (s.x - sq.x) / (sq.rx + 0.2), ez = (s.z - sq.z) / (sq.rz + 0.2);
      let hit = false;
      if (playing && ex * ex + ez * ez < 1) {
        hit = true;
        api.killSoldiers(1 + Math.floor(G.D / 3), s.x, s.z);
        api.burst(s.x, 0.8, s.z, 8, 1, 0.45, 0.1, 5);
        api.sfx.hit();
      }
      if (hit || s.life <= 0) { api.group.remove(s.mesh); s.mesh.geometry.dispose(); shots.splice(i, 1); }
    }

    // barrels: the squad walking into one sets it off
    for (const b of barrels) {
      if (!b.alive) continue;
      const ex = (b.x - sq.x) / (sq.rx + 0.3), ez = (b.z - sq.z) / (sq.rz + 0.3);
      if (playing && ex * ex + ez * ez < 1) blowBarrel(b);
    }
  }

  function destroyTurret(t) {
    t.alive = false;
    t.obj.visible = false;
    api.burst(t.x, 1, t.z, 16, 0.45, 0.47, 0.52, 7);
    api.burst(t.x, 1, t.z, 10, 1, 0.5, 0.1, 6);
    api.sfx.boom();
    api.shake(0.2);
  }

  function blowBarrel(b) {
    b.alive = false;
    b.obj.visible = false;
    explode(b.x, b.z, 3);
    api.floatText('BOOM!', b.x, 2, b.z, 'good');
  }

  // returns true if the bullet was absorbed by a hazard
  function bulletHit(bx, z0, z1, dmg) {
    for (const t of turrets) {
      if (t.alive && Math.abs(bx - t.x) < 0.9 && t.z < z0 + 0.3 && t.z > z1 - 0.3) {
        t.hp -= dmg; t.flash = 0.06;
        if (t.hp <= 0) destroyTurret(t);
        return true;
      }
    }
    for (const b of barrels) {
      if (b.alive && Math.abs(bx - b.x) < 0.45 && b.z < z0 + 0.3 && b.z > z1 - 0.3) {
        b.hp -= dmg;
        if (b.hp <= 0) blowBarrel(b);
        return true;
      }
    }
    return false;
  }

  return { build, update, addZone, bulletHit, explode, get turrets() { return turrets; }, get zones() { return zones; } };
}
