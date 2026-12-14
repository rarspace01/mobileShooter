// Boss types. Each one has its own model and attack pattern; every attack is telegraphed with a
// danger zone on the ground so the player can steer out of it.
import * as THREE from 'three';
import { makeBoss, makeTank, makeTotem, makeBull } from './models.js';

// share of the squad one boss hit can take at most: standing still against a boss is deadly
const BOSS_HIT = 0.5;

export const BOSS_NAMES = { brute: 'THE BRUTE', tank: 'IRON TANK', totem: 'WARLOCK TOTEM', bull: 'RAMPAGE BULL' };

export function createBoss(def, api) {
  const kind = def.kind || 'brute';
  const scale = def.scale;
  const obj = kind === 'tank' ? makeTank({ color: def.color })
    : kind === 'totem' ? makeTotem({ color: def.color })
      : kind === 'bull' ? makeBull({ color: def.color })
        : makeBoss({ jacket: def.color });
  obj.scale.setScalar(scale);
  obj.position.set(0, 0, def.z);
  api.group.add(obj);
  const u = obj.userData;

  const boss = {
    kind, name: BOSS_NAMES[kind], obj,
    x: 0, z: def.z, hp: def.hp, maxHp: def.hp,
    active: false, dead: false, flashT: 0, deathT: 0, t: 0,
    halfWidth: { brute: 1.3, tank: 1.6, totem: 1.1, bull: 1.3 }[kind] * scale,
    barHeight: { brute: 5.6, tank: 4.2, totem: 7.6, bull: 4.6 }[kind] * scale,
  };
  const sq = () => api.G.squad;
  const L = () => api.G.L;
  const rage = () => (boss.hp / boss.maxHp < 0.4 ? 1 : 0); // faster / extra attacks when hurt

  // ---------------- THE BRUTE: stomps up, shockwave slams with one safe gap, throws boulders ----------------
  let slam = null, attackT = 1.0, throwNext = false;
  function brute(dt) {
    const s = sq();
    const holdZ = s.z - 11;
    if (!slam) boss.x += (s.x - boss.x) * Math.min(1, dt * 1.6);
    if (boss.z < holdZ - 0.2) {
      boss.z += Math.min(holdZ - boss.z, def.speed * 2.2 * dt);
      boss.t += dt * 6;
      u.legL.rotation.x = Math.sin(boss.t) * 0.5;
      u.legR.rotation.x = -Math.sin(boss.t) * 0.5;
      u.armL.rotation.x = -Math.sin(boss.t) * 0.4;
      u.armR.rotation.x = Math.sin(boss.t) * 0.4;
      u.body.position.y = Math.abs(Math.sin(boss.t)) * 0.12;
    } else {
      boss.z = holdZ;
      u.legL.rotation.x = u.legR.rotation.x = 0;
      u.body.position.y = 0;
    }
    if (slam) {
      slam.t += dt;
      const k = slam.t / slam.delay;
      // raise both arms during the warning, smash down at the end
      u.armL.rotation.x = u.armR.rotation.x = k < 1 ? -2.8 * Math.min(1, k * 1.6) : -2.8 + Math.min(1, (k - 1) * 6) * 2.8;
      if (slam.t > slam.delay + 0.35) slam = null;
      return;
    }
    attackT -= dt;
    if (attackT > 0) return;
    if (throwNext) {
      // boulder at the squad's current position
      attackT = rage() ? 1.0 : 1.4;
      lob(boss.x + 0.9 * scale, 3.2 * scale, boss.z + 0.5, s.x, s.z - 0.3, 1.6, 1.1, 0x7a6a58, 0.45);
      u.armR.rotation.x = -2.6;
    } else {
      // shockwave across the whole road, except one gap away from the squad
      attackT = rage() ? 1.1 : 1.6;
      const gaps = [-3.7, 0, 3.7].filter((g) => Math.abs(g - s.x) > 1.5); // a gap is wide enough for a full squad
      const gap = gaps[Math.floor(Math.random() * gaps.length)];
      const delay = rage() ? 1.15 : 1.4;
      const z0 = s.z + s.rz + 0.6, z1 = s.z - s.rz - 0.6;
      slam = { t: 0, delay };
      for (const [x0, x1] of [[-6, gap - 2.3], [gap + 2.3, 6]]) {
        if (x1 - x0 < 0.2) continue;
        api.addZone({ x0, x1, z0, z1, delay });
      }
      api.anim((dt2) => {
        if (!slam || slam.t < delay) return !!slam;
        api.shake(0.45); api.sfx.boom();
        api.burst(boss.x, 0.3, boss.z + 2, 20, 0.85, 0.75, 0.55, 8);
        api.killInArea((x, z) => z < z0 && z > z1 && (x < gap - 2.3 || x > gap + 2.3), s.x, s.z, BOSS_HIT);
        return false;
      });
    }
    throwNext = !throwNext;
  }

  // ---------------- IRON TANK: keeps distance, strafes, shells the squad ----------------
  let fireT = 1.5;
  function tank(dt, time) {
    const s = sq();
    const targetZ = s.z - 17;
    boss.z += Math.sign(targetZ - boss.z) * Math.min(Math.abs(targetZ - boss.z), def.speed * 1.5 * dt);
    boss.x = Math.sin(time * 0.55) * 3.2;
    u.turret.rotation.y = Math.atan2(s.x - boss.x, s.z - boss.z);
    u.barrel.position.z += (0.6 - u.barrel.position.z) * Math.min(1, dt * 6);
    fireT -= dt;
    if (fireT <= 0) {
      fireT = rage() ? 1.5 : 1.9;
      // enraged: a second shell to one side, so there is always a gap to dodge into
      const side = s.x > 2 ? -1 : s.x < -2 ? 1 : Math.random() < 0.5 ? -1 : 1;
      const targets = rage() ? [s.x, s.x + side * 3.4] : [s.x];
      for (const tx of targets) shell(tx, s.z - 0.3);
      u.barrel.position.z = 0.1; // recoil
      api.sfx.boom();
      api.burst(boss.x, 2.4 * scale, boss.z + 2.6 * scale, 6, 1, 0.7, 0.2, 3);
    }
  }
  function shell(tx, tz) {
    lob(boss.x, 2.3 * scale, boss.z + 2.5 * scale, tx, tz, 1.7, 1.2, 0x2b2b2b, 0.28);
  }
  // a projectile in an arc that lands on a telegraphed zone
  function lob(sx, sy, sz, tx, tz, r, delay, color, size) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), new THREE.MeshLambertMaterial({ color }));
    api.group.add(mesh);
    let t = 0;
    const zone = api.addZone({
      x: tx, z: tz, r, delay,
      onTrigger: (inside) => {
        api.shake(0.3); api.sfx.boom();
        api.burst(tx, 0.4, tz, 16, 1, 0.55, 0.1, 7);
        api.killInArea(inside, tx, tz, BOSS_HIT);
      },
    });
    api.anim((dt) => {
      t += dt;
      const k = Math.min(1, t / delay);
      mesh.position.set(sx + (tx - sx) * k, sy + Math.sin(k * Math.PI) * 6 * (1 - k * 0.3), sz + (tz - sz) * k);
      if (k >= 1 || zone.done) { api.group.remove(mesh); mesh.geometry.dispose(); return false; }
      return true;
    });
  }

  // ---------------- WARLOCK TOTEM: summons minions, calls lightning ----------------
  let summonT = 2.0, boltT = 3.2;
  function totem(dt, time) {
    const s = sq();
    const targetZ = s.z - 20;
    boss.z += Math.sign(targetZ - boss.z) * Math.min(Math.abs(targetZ - boss.z), 3 * dt);
    boss.x = Math.sin(time * 0.4) * 2;
    u.body.position.y = 0.4 + Math.sin(time * 2) * 0.25;
    u.orb.rotation.y += dt * 2; u.orb.rotation.x += dt;
    summonT -= dt;
    const charging = summonT < 0.8;
    u.eyeMat.color.setHex(charging ? 0xffffff : 0xb84dff);
    if (summonT <= 0) {
      summonT = rage() ? 3.2 : 4.5;
      const n = 8 + Math.min(10, L() * 2);
      for (let i = 0; i < n; i++) {
        const x = -4.8 + (i % 8) * (9.6 / 7) + (Math.random() - 0.5) * 0.3;
        api.spawnEnemy(x, boss.z + 2.2 + Math.floor(i / 8) * 0.8, L() >= 4 && i % 5 === 0 ? 1 : 0);
      }
      api.burst(boss.x, 6.3 * scale, boss.z, 20, 0.75, 0.4, 1, 6);
      api.sfx.boom();
    }
    boltT -= dt;
    if (boltT <= 0) {
      boltT = rage() ? 1.4 : 2.1;
      const bx = THREE.MathUtils.clamp(s.x + (Math.random() - 0.5) * 2, -5, 5), bz = s.z - 0.3;
      api.addZone({
        x: bx, z: bz, r: 1.5, delay: 1.0, color: 0xb84dff,
        onTrigger: (inside) => {
          api.shake(0.25); api.sfx.boom();
          bolt(bx, bz);
          api.burst(bx, 0.4, bz, 14, 0.8, 0.5, 1, 7);
          api.killInArea(inside, bx, bz, BOSS_HIT);
        },
      });
    }
  }
  function bolt(x, z) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 14, 6), new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true }));
    mesh.position.set(x, 7, z);
    api.group.add(mesh);
    let t = 0;
    api.anim((dt) => {
      t += dt;
      mesh.material.opacity = 1 - t / 0.25;
      if (t > 0.25) { api.group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); return false; }
      return true;
    });
  }

  // ---------------- RAMPAGE BULL: marks a lane, then charges through it ----------------
  let bullState = 'approach', bullT = 0, chargeX = 0, hitDone = false;
  function bull(dt) {
    const s = sq();
    const homeZ = s.z - 20;
    const legs = u.legs;
    const gallop = (speed) => { boss.t += dt * speed; legs.forEach((l, i) => { l.rotation.x = Math.sin(boss.t + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * 0.7; }); };
    if (bullState === 'approach') {
      boss.z += Math.min(homeZ - boss.z, 13 * dt);
      obj.rotation.y = 0;
      gallop(10);
      if (boss.z >= homeZ - 0.2) { bullState = 'aim'; bullT = rage() ? 0.45 : 0.8; }
    } else if (bullState === 'aim') {
      boss.z = homeZ;
      boss.x += (s.x - boss.x) * Math.min(1, dt * 2.5);
      u.head.rotation.x = Math.sin(performance.now() / 70) * 0.12; // pawing / snorting
      legs[0].rotation.x = Math.sin(performance.now() / 120) * 0.5;
      bullT -= dt;
      if (bullT <= 0) {
        chargeX = THREE.MathUtils.clamp(boss.x, -4.7, 4.7);
        boss.x = chargeX;
        bullState = 'warn';
        api.addZone({ x0: chargeX - 1.5, x1: chargeX + 1.5, z0: s.z + s.rz + 1, z1: boss.z + 2, delay: rage() ? 0.75 : 1.0, color: 0xff6a1a });
        bullT = rage() ? 0.75 : 1.0;
      }
    } else if (bullState === 'warn') {
      u.head.rotation.x = 0.35; // head down
      bullT -= dt;
      if (bullT <= 0) { bullState = 'charge'; hitDone = false; api.sfx.boom(); }
    } else if (bullState === 'charge') {
      boss.z += 28 * dt;
      gallop(30);
      if (!hitDone && boss.z + 2 * scale >= s.z - s.rz) {
        hitDone = true;
        api.shake(0.45);
        api.killInArea((x) => Math.abs(x - chargeX) < 1.5, chargeX, s.z, BOSS_HIT);
        api.burst(chargeX, 0.5, s.z, 16, 0.6, 0.45, 0.3, 8);
      }
      if (boss.z > s.z + 12) { bullState = 'approach'; boss.z = s.z - 32; u.head.rotation.x = 0; }
    }
  }

  boss.update = function (dt, time) {
    if (kind === 'tank') tank(dt, time);
    else if (kind === 'totem') totem(dt, time);
    else if (kind === 'bull') bull(dt);
    else brute(dt);
    obj.position.set(boss.x, obj.position.y, boss.z);
  };
  // only the bull runs past the squad, the others stay in front
  boss.inFront = () => !(kind === 'bull' && boss.z > sq().z - 2);

  boss.flash = function (dt) {
    if (boss.flashT <= 0) return;
    boss.flashT -= dt;
    const f = boss.flashT > 0 ? 0.22 : 0;
    u.mat.emissive.setRGB(f, f, f);
  };

  boss.deathUpdate = function (dt) {
    boss.deathT += dt;
    obj.rotation.x = -Math.min(Math.PI / 2, boss.deathT * 3) * (kind === 'tank' ? 0.15 : 1);
    obj.position.y = -Math.max(0, boss.deathT - 0.6) * 2;
  };

  return boss;
}
